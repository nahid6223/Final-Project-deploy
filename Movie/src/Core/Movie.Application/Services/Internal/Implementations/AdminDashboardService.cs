using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Movie.Application.Common;
using Movie.Application.Dtos.Admin;
using Movie.Application.Services.External.Interfaces;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Identity;

namespace Movie.Application.Services.Internal.Implementations
{
    /// <summary>
    /// Admin dashboard analytics. Every method is cached in Redis for 5 minutes under the
    /// <see cref="CacheEntities.Dashboard"/> namespace — these aggregates are read-heavy and
    /// don't need to be real-time, and it keeps the heavier scans (e.g. genre popularity over
    /// all completed watch history) off the DB on every dashboard load.
    /// </summary>
    public class AdminDashboardService : IAdminDashboardService
    {
        private static readonly TimeSpan Ttl = TimeSpan.FromMinutes(1);

        private readonly UserManager<AppUser> _userManager;
        private readonly IFilmRepository _filmRepository;
        private readonly ISeriesRepository _seriesRepository;
        private readonly IWatchHistoryRepository _watchHistoryRepository;
        private readonly IPaymentRepository _paymentRepository;
        private readonly ICacheService _cache;

        public AdminDashboardService(
            UserManager<AppUser> userManager,
            IFilmRepository filmRepository,
            ISeriesRepository seriesRepository,
            IWatchHistoryRepository watchHistoryRepository,
            IPaymentRepository paymentRepository,
            ICacheService cache)
        {
            _userManager = userManager;
            _filmRepository = filmRepository;
            _seriesRepository = seriesRepository;
            _watchHistoryRepository = watchHistoryRepository;
            _paymentRepository = paymentRepository;
            _cache = cache;
        }

        public Task<DashboardStatsDto> GetStatsAsync() =>
            _cache.GetOrSetAsync(CacheEntities.Dashboard, "stats", Ttl, GetStatsUncachedAsync);

        private async Task<DashboardStatsDto> GetStatsUncachedAsync()
        {
            var users = _userManager.Users;
            var todayUtc = DateTime.UtcNow.Date;
            var weekAgo = todayUtc.AddDays(-6); // "this week" = the last 7 days, inclusive of today

            var totalUsers = await users.CountAsync(u => !u.IsDeleted);
            var pro = await users.CountAsync(u => !u.IsDeleted && u.SubscriptionTier == SubscriptionTier.Pro);
            var proPlus = await users.CountAsync(u => !u.IsDeleted && u.SubscriptionTier == SubscriptionTier.ProPlus);
            var newToday = await users.CountAsync(u => !u.IsDeleted && u.CreatedAt >= todayUtc);
            var newThisWeek = await users.CountAsync(u => !u.IsDeleted && u.CreatedAt >= weekAgo);

            var totalFilms = await _filmRepository.CountAsync(f => !f.IsDeleted);
            var totalSeries = await _seriesRepository.CountAsync(s => !s.IsDeleted);

            return new DashboardStatsDto(
                totalUsers, totalFilms, totalSeries,
                pro + proPlus, pro, proPlus,
                newToday, newThisWeek);
        }

        public Task<List<UserGrowthPointDto>> GetUserGrowthAsync(int days)
        {
            if (days < 1) days = 30;
            if (days > 365) days = 365;
            return _cache.GetOrSetAsync(CacheEntities.Dashboard, $"growth:{days}", Ttl, () => GetUserGrowthUncachedAsync(days));
        }

        private async Task<List<UserGrowthPointDto>> GetUserGrowthUncachedAsync(int days)
        {
            // `days` daily buckets ending today (UTC), zero-filled for days with no signups.
            var startUtc = DateTime.UtcNow.Date.AddDays(-(days - 1));

            var grouped = await _userManager.Users
                .Where(u => !u.IsDeleted && u.CreatedAt >= startUtc)
                .GroupBy(u => u.CreatedAt.Date)
                .Select(g => new { Date = g.Key, Count = g.Count() })
                .ToListAsync();

            var byDate = grouped.ToDictionary(x => x.Date, x => x.Count);

            var result = new List<UserGrowthPointDto>(days);
            for (var i = 0; i < days; i++)
            {
                var d = startUtc.AddDays(i);
                result.Add(new UserGrowthPointDto(d, byDate.TryGetValue(d, out var c) ? c : 0));
            }
            return result;
        }

        public Task<SubscriptionDistributionDto> GetSubscriptionDistributionAsync() =>
            _cache.GetOrSetAsync(CacheEntities.Dashboard, "subs-dist", Ttl, GetSubscriptionDistributionUncachedAsync);

        private async Task<SubscriptionDistributionDto> GetSubscriptionDistributionUncachedAsync()
        {
            var users = _userManager.Users;
            var standard = await users.CountAsync(u => !u.IsDeleted && u.SubscriptionTier == SubscriptionTier.Standard);
            var pro = await users.CountAsync(u => !u.IsDeleted && u.SubscriptionTier == SubscriptionTier.Pro);
            var proPlus = await users.CountAsync(u => !u.IsDeleted && u.SubscriptionTier == SubscriptionTier.ProPlus);
            return new SubscriptionDistributionDto(standard, pro, proPlus);
        }

        public Task<List<GenrePopularityItemDto>> GetGenrePopularityAsync(int take)
        {
            if (take < 1) take = 8;
            if (take > 50) take = 50;
            return _cache.GetOrSetAsync(CacheEntities.Dashboard, $"genres:{take}", Ttl, () => GetGenrePopularityUncachedAsync(take));
        }

        private async Task<List<GenrePopularityItemDto>> GetGenrePopularityUncachedAsync(int take)
        {
            // Popularity = number of COMPLETED watches whose film/series carries each genre.
            // Loads completed watch history with genre includes and tallies in memory (mirrors
            // WatchHistoryService.GetGenreStatsAsync). Potentially heavy at scale — the 5-min
            // cache above keeps it off the hot path; a WatchHistory(UserId,IsCompleted) index and
            // the FilmCategories/SeriesCategories PKs keep the load bounded.
            var completed = await _watchHistoryRepository.GetAllAsync(
                predicate: w => w.IsCompleted,
                include: q => q
                    .Include(w => w.Film)
                        .ThenInclude(f => f!.FilmCategories)
                            .ThenInclude(fc => fc.Category)
                    .Include(w => w.Episode)
                        .ThenInclude(e => e!.Season)
                            .ThenInclude(s => s.Series)
                                .ThenInclude(s => s.SeriesCategories)
                                    .ThenInclude(sc => sc.Category));

            var names = new List<string>();
            foreach (var w in completed)
            {
                if (w.Film != null)
                    names.AddRange(w.Film.FilmCategories.Select(fc => fc.Category.Name));
                else if (w.Episode?.Season?.Series != null)
                    names.AddRange(w.Episode.Season.Series.SeriesCategories.Select(sc => sc.Category.Name));
            }

            return names
                .GroupBy(n => n)
                .Select(g => new GenrePopularityItemDto(g.Key, g.Count()))
                .OrderByDescending(g => g.Count)
                .ThenBy(g => g.Genre)
                .Take(take)
                .ToList();
        }

        public Task<List<RecentUserDto>> GetRecentUsersAsync(int take)
        {
            take = Clamp(take);
            return _cache.GetOrSetAsync(CacheEntities.Dashboard, $"recent-users:{take}", Ttl, () => GetRecentUsersUncachedAsync(take));
        }

        private Task<List<RecentUserDto>> GetRecentUsersUncachedAsync(int take) =>
            _userManager.Users
                .Where(u => !u.IsDeleted)
                .OrderByDescending(u => u.CreatedAt)
                .Take(take)
                .Select(u => new RecentUserDto(u.Id, u.UserName ?? string.Empty, u.Email ?? string.Empty, u.CreatedAt))
                .ToListAsync();

        public Task<List<RecentContentDto>> GetRecentContentAsync(int take)
        {
            take = Clamp(take);
            return _cache.GetOrSetAsync(CacheEntities.Dashboard, $"recent-content:{take}", Ttl, () => GetRecentContentUncachedAsync(take));
        }

        private async Task<List<RecentContentDto>> GetRecentContentUncachedAsync(int take)
        {
            var films = await _filmRepository.GetAll(f => !f.IsDeleted)
                .OrderByDescending(f => f.CreatedAt)
                .Take(take)
                .Select(f => new RecentContentDto(f.Id, f.Title, "Film", f.PosterUrl, f.CreatedAt))
                .ToListAsync();

            var series = await _seriesRepository.GetAll(s => !s.IsDeleted)
                .OrderByDescending(s => s.CreatedAt)
                .Take(take)
                .Select(s => new RecentContentDto(s.Id, s.Title, "Series", s.PosterUrl, s.CreatedAt))
                .ToListAsync();

            return films.Concat(series)
                .OrderByDescending(c => c.CreatedAt)
                .Take(take)
                .ToList();
        }

        public Task<List<RecentSubscriptionDto>> GetRecentSubscriptionsAsync(int take)
        {
            take = Clamp(take);
            return _cache.GetOrSetAsync(CacheEntities.Dashboard, $"recent-subs:{take}", Ttl, () => GetRecentSubscriptionsUncachedAsync(take));
        }

        private async Task<List<RecentSubscriptionDto>> GetRecentSubscriptionsUncachedAsync(int take)
        {
            // Driven by the Payments table — the same source of truth as MRR — so the two never drift.
            // (Previously read AppUser.SubscriptionStartedAt, which is only stamped by the
            // checkout.session.completed webhook; when Stripe delivers invoice.payment_succeeded /
            // customer.subscription.updated but not that event, the tier + payment land but StartedAt
            // stays null, so a real subscription silently went missing here while MRR still showed it.)
            //
            // Every successful charge (initial OR renewal) is a Payment row, so we surface each paying
            // user just once — at their most recent payment — mirroring the old "one row per user"
            // shape rather than repeating a user for each renewal. Payments is small; dedup/order in
            // memory, exactly as GetMrrUncachedAsync does.
            var payments = await _paymentRepository.GetAllAsync();
            if (payments.Count == 0) return new List<RecentSubscriptionDto>();

            var latestPerUser = payments
                .Where(p => p.Tier != SubscriptionTier.Standard)
                .GroupBy(p => p.AppUserId)
                .Select(g => g.OrderByDescending(p => p.PaidAt).First())
                .OrderByDescending(p => p.PaidAt)
                .Take(take)
                .ToList();

            if (latestPerUser.Count == 0) return new List<RecentSubscriptionDto>();

            var userIds = latestPerUser.Select(p => p.AppUserId).ToList();
            var names = await _userManager.Users
                .Where(u => userIds.Contains(u.Id))
                .Select(u => new { u.Id, u.UserName })
                .ToDictionaryAsync(u => u.Id, u => u.UserName ?? string.Empty);

            return latestPerUser
                .Select(p => new RecentSubscriptionDto(
                    p.AppUserId,
                    names.TryGetValue(p.AppUserId, out var n) ? n : string.Empty,
                    p.Tier.ToString(),
                    p.PaidAt))
                .ToList();
        }

        public Task<MrrDto> GetMrrAsync(int days)
        {
            if (days < 1) days = 30;
            if (days > 365) days = 365;
            return _cache.GetOrSetAsync(CacheEntities.Dashboard, $"mrr:{days}", Ttl, () => GetMrrUncachedAsync(days));
        }

        private async Task<MrrDto> GetMrrUncachedAsync(int days)
        {
            var start = DateTime.UtcNow.Date.AddDays(-(days - 1));

            var payments = await _paymentRepository.GetAllAsync();

            // No payments recorded yet (fresh install / pre-first-billing) — return an empty, non-broken
            // shape so the client shows a "building up data" state rather than erroring.
            if (payments.Count == 0)
                return new MrrDto(0m, "usd", 0, ZeroTrend(start, days));

            var currency = payments[0].Currency ?? "usd";

            // ---- Current MRR ----
            // The latest recorded payment for each user who STILL has an active paid subscription,
            // normalised to a monthly figure: monthly → full amount, annual → amount ÷ 12.
            var now = DateTime.UtcNow;
            var activeUserIds = (await _userManager.Users
                .Where(u => !u.IsDeleted
                    && u.SubscriptionTier != SubscriptionTier.Standard
                    && (u.SubscriptionExpiresAt == null || u.SubscriptionExpiresAt > now))
                .Select(u => u.Id)
                .ToListAsync()).ToHashSet();

            var mrrCents = payments
                .Where(p => activeUserIds.Contains(p.AppUserId))
                .GroupBy(p => p.AppUserId)
                .Select(g => g.OrderByDescending(p => p.PaidAt).First())
                .Sum(p => string.Equals(p.BillingInterval, "year", StringComparison.OrdinalIgnoreCase)
                    ? p.Amount / 12m
                    : (decimal)p.Amount);

            // ---- Trend: actual revenue collected per day over the window (zero-filled) ----
            var byDay = payments
                .Where(p => p.PaidAt >= start)
                .GroupBy(p => p.PaidAt.Date)
                .ToDictionary(g => g.Key, g => g.Sum(p => (decimal)p.Amount));

            var trend = new List<RevenuePointDto>(days);
            for (var i = 0; i < days; i++)
            {
                var d = start.AddDays(i);
                var cents = byDay.TryGetValue(d, out var c) ? c : 0m;
                trend.Add(new RevenuePointDto(d, ToMajor(cents)));
            }

            return new MrrDto(ToMajor(mrrCents), currency, payments.Count, trend);
        }

        // Stripe amounts are in the smallest currency unit (cents) → major units (dollars), 2 dp.
        private static decimal ToMajor(decimal smallestUnit) => Math.Round(smallestUnit / 100m, 2);

        private static List<RevenuePointDto> ZeroTrend(DateTime start, int days)
        {
            var list = new List<RevenuePointDto>(days);
            for (var i = 0; i < days; i++) list.Add(new RevenuePointDto(start.AddDays(i), 0m));
            return list;
        }

        private static int Clamp(int take) => take < 1 ? 8 : take > 50 ? 50 : take;
    }
}
