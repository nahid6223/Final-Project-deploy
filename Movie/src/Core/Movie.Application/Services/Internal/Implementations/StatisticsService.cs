using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Movie.Application.Common;
using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.Statistics;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Content;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class StatisticsService : IStatisticsService
    {
        private readonly IWatchHistoryRepository _watchHistoryRepository;
        private readonly ISeriesRepository _seriesRepository;
        private readonly IEpisodeRepository _episodeRepository;
        private readonly IReviewRepository _reviewRepository;
        private readonly UserManager<AppUser> _userManager;

        public StatisticsService(
            IWatchHistoryRepository watchHistoryRepository,
            ISeriesRepository seriesRepository,
            IEpisodeRepository episodeRepository,
            IReviewRepository reviewRepository,
            UserManager<AppUser> userManager)
        {
            _watchHistoryRepository = watchHistoryRepository;
            _seriesRepository = seriesRepository;
            _episodeRepository = episodeRepository;
            _reviewRepository = reviewRepository;
            _userManager = userManager;
        }

        public async Task<WrappedStatsDto> GetWrappedStatsAsync(Guid userId, string scope, int? year)
        {
            var (start, end, normalizedScope, resolvedYear) = ResolveRange(scope, year);

            // Scope daxilində tamamlanmış (IsCompleted) baxış tarixçəsi — bütün hesablamaların əsası
            var baseQuery = _watchHistoryRepository.GetAll(
                w => w.UserId == userId
                     && w.IsCompleted
                     && w.WatchedAt >= start
                     && w.WatchedAt < end);

            var filmQuery = baseQuery.Where(w => w.FilmId != null);
            var episodeQuery = baseQuery.Where(w => w.EpisodeId != null);

            // 1. TotalFilmsWatched = Σ WatchCount (Film)
            var totalFilmsWatched = await filmQuery.SumAsync(w => (int?)w.WatchCount) ?? 0;

            // 3. TotalEpisodesWatched = Σ WatchCount (Episode)
            var totalEpisodesWatched = await episodeQuery.SumAsync(w => (int?)w.WatchCount) ?? 0;

            // 4. TotalWatchTimeMinutes = Σ(DurationMinutes * WatchCount), Film + Episode
            var filmMinutes = await filmQuery.SumAsync(w => (int?)(w.Film!.DurationMinutes * w.WatchCount)) ?? 0;
            var episodeMinutes = await episodeQuery.SumAsync(w => (int?)(w.Episode!.DurationMinutes * w.WatchCount)) ?? 0;
            var totalWatchTimeMinutes = filmMinutes + episodeMinutes;

            // Scope daxilində baxılmış distinct serialların id-ləri
            var watchedSeriesIds = await episodeQuery
                .Select(w => w.Episode!.Season.SeriesId)
                .Distinct()
                .ToListAsync();

            // 2. TotalSeriesCompleted = bütün epizodları IsCompleted olan serialların sayı (bir dəfə sayılır)
            var totalSeriesCompleted = await CalculateSeriesCompletedAsync(userId, watchedSeriesIds);

            // 5. GenreBreakdown = Category üzrə say + faiz (Film + Series)
            var genreBreakdown = await CalculateGenreBreakdownAsync(filmQuery, watchedSeriesIds);

            // 6. TopActor = baxılmış kontentin cast-ları arasında ən çox rast gəlinən aktyor
            var topActor = await CalculateTopActorAsync(filmQuery, watchedSeriesIds);

            // 7. MostWatchedCountry = baxılmış film/serialların ölkələri arasında ən çox rast gəlinən
            var mostWatchedCountry = await CalculateMostWatchedCountryAsync(filmQuery, watchedSeriesIds);

            // 8. RatingStyle = istifadəçinin orta reytinqi vs platforma orta reytinqi (eyni pəncərə)
            var ratingStyle = await CalculateRatingStyleAsync(userId, start, end);

            // 9. MostRewatched = ən çox təkrar baxılmış film/serial ("On repeat")
            var mostRewatched = await CalculateMostRewatchedAsync(filmQuery, episodeQuery);

            // 10. MostActiveDay = həftənin ən çox baxış olan günü
            var mostActiveDay = await CalculateMostActiveDayAsync(baseQuery);

            // 11. LongestStreak / PointsEarnedInPeriod = mövcud AppUser sahələrindən
            var user = await _userManager.FindByIdAsync(userId.ToString());

            return new WrappedStatsDto
            {
                Scope = normalizedScope,
                Year = resolvedYear,
                TotalFilmsWatched = totalFilmsWatched,
                TotalSeriesCompleted = totalSeriesCompleted,
                TotalEpisodesWatched = totalEpisodesWatched,
                TotalWatchTimeMinutes = totalWatchTimeMinutes,
                GenreBreakdown = genreBreakdown,
                TopActor = topActor,
                MostWatchedCountry = mostWatchedCountry,
                RatingStyle = ratingStyle,
                MostRewatched = mostRewatched,
                MostActiveDay = mostActiveDay,
                LongestStreak = user?.LongestStreak ?? 0,
                PointsEarnedInPeriod = user?.Points ?? 0
            };
        }

        // Qismən baxılmış seriallar (≥1 epizod tamamlanıb, hamısı yox). Scope YOXDUR — cari vəziyyətdir.
        public async Task<List<InProgressSeriesDto>> GetInProgressSeriesAsync(Guid userId)
        {
            var completed = await _watchHistoryRepository
                .GetAll(w => w.UserId == userId && w.IsCompleted && w.EpisodeId != null)
                .Select(w => new
                {
                    EpisodeId = w.EpisodeId!.Value,
                    SeriesId = w.Episode!.Season.SeriesId,
                    SeasonNumber = w.Episode.Season.SeasonNumber,
                    EpisodeNumber = w.Episode.EpisodeNumber,
                    EpisodeTitle = w.Episode.Title,
                    w.WatchedAt
                })
                .ToListAsync();

            if (completed.Count == 0)
                return new List<InProgressSeriesDto>();

            var seriesIds = completed.Select(c => c.SeriesId).Distinct().ToList();

            var episodes = await _episodeRepository
                .GetAll(e => seriesIds.Contains(e.Season.SeriesId))
                .Select(e => new
                {
                    e.Id,
                    SeriesId = e.Season.SeriesId,
                    SeasonNumber = e.Season.SeasonNumber,
                    e.EpisodeNumber,
                    e.Title
                })
                .ToListAsync();
            var episodesBySeries = episodes.GroupBy(e => e.SeriesId).ToDictionary(g => g.Key, g => g.ToList());

            var seriesInfo = await _seriesRepository
                .GetAll(s => seriesIds.Contains(s.Id))
                .Select(s => new { s.Id, s.Title, s.PosterUrl })
                .ToListAsync();
            var seriesLookup = seriesInfo.ToDictionary(s => s.Id);

            var result = new List<(InProgressSeriesDto Dto, DateTime LastWatched)>();

            foreach (var group in completed.GroupBy(c => c.SeriesId))
            {
                var sid = group.Key;
                if (!seriesLookup.TryGetValue(sid, out var series)) continue;
                if (!episodesBySeries.TryGetValue(sid, out var allEps) || allEps.Count == 0) continue;

                var completedEpisodeIds = group.Select(c => c.EpisodeId).ToHashSet();
                var watchedCount = completedEpisodeIds.Count;
                var total = allEps.Count;

                // yalnız qismən baxılanlar
                if (watchedCount < 1 || watchedCount >= total) continue;

                // cari = ən son baxılan epizod (Continue Watching məntiqi)
                var last = group.OrderByDescending(c => c.WatchedAt).First();

                // növbəti = sıra üzrə (season, episode) baxılmamış ilk epizod
                var next = allEps
                    .OrderBy(e => e.SeasonNumber).ThenBy(e => e.EpisodeNumber)
                    .FirstOrDefault(e => !completedEpisodeIds.Contains(e.Id));

                var dto = new InProgressSeriesDto(
                    sid,
                    series.Title,
                    series.PosterUrl,
                    last.SeasonNumber,
                    last.EpisodeNumber,
                    last.EpisodeTitle,
                    watchedCount,
                    total,
                    next?.Id,
                    next?.SeasonNumber,
                    next?.EpisodeNumber,
                    next?.Title
                );

                result.Add((dto, last.WatchedAt));
            }

            // ən son aktiv olanlar əvvəldə
            return result
                .OrderByDescending(x => x.LastWatched)
                .Select(x => x.Dto)
                .ToList();
        }

        // Tam tamamlanmış film + seriallar, scope/year pəncərəsi ilə süzülmüş, süzgəc/sıralama + səhifələnmiş.
        public async Task<PagedResultDto<CompletedItemDto>> GetCompletedAsync(
            Guid userId, string scope, int? year, int page, int pageSize, string? contentType, string? sortBy, int? ratingFilter)
        {
            var (start, end, _, _) = ResolveRange(scope, year);

            var wantFilms = !string.Equals(contentType, "Series", StringComparison.OrdinalIgnoreCase);
            var wantSeries = !string.Equals(contentType, "Film", StringComparison.OrdinalIgnoreCase);

            // İstifadəçinin öz reytinqləri (Review.Rating) — film/serial üzrə lookup
            var userReviews = await _reviewRepository
                .GetAll(r => r.UserId == userId && r.Rating != null)
                .Select(r => new { r.FilmId, r.SeriesId, Rating = r.Rating!.Value })
                .ToListAsync();
            var filmRatingLookup = userReviews.Where(r => r.FilmId != null)
                .GroupBy(r => r.FilmId!.Value).ToDictionary(g => g.Key, g => g.Max(r => r.Rating));
            var seriesRatingLookup = userReviews.Where(r => r.SeriesId != null)
                .GroupBy(r => r.SeriesId!.Value).ToDictionary(g => g.Key, g => g.Max(r => r.Rating));

            var items = new List<CompletedItemDto>();

            // Filmlər: tamamlanmış film baxışları, scope daxilində (tamamlanma tarixi = WatchedAt)
            if (wantFilms)
            {
                var filmRows = await _watchHistoryRepository
                    .GetAll(w => w.UserId == userId && w.IsCompleted && w.FilmId != null
                                 && w.WatchedAt >= start && w.WatchedAt < end)
                    .Select(w => new
                    {
                        Id = w.FilmId!.Value,
                        Title = w.Film!.Title,
                        Poster = w.Film.PosterUrl,
                        Imdb = w.Film.ImdbRating,
                        w.WatchedAt
                    })
                    .ToListAsync();

                items.AddRange(filmRows.Select(r => new CompletedItemDto(
                    "Film", r.Id, r.Title, r.Poster, r.WatchedAt, r.Imdb,
                    filmRatingLookup.TryGetValue(r.Id, out var ur) ? ur : (int?)null)));
            }

            // Seriallar: bütün epizodları tamamlanmış olanlar; tamamlanma tarixi = ən son epizod baxışı
            if (wantSeries)
            {
                var epRows = await _watchHistoryRepository
                    .GetAll(w => w.UserId == userId && w.IsCompleted && w.EpisodeId != null)
                    .Select(w => new { SeriesId = w.Episode!.Season.SeriesId, EpisodeId = w.EpisodeId!.Value, w.WatchedAt })
                    .ToListAsync();

                var perSeries = epRows
                    .GroupBy(x => x.SeriesId)
                    .Select(g => new
                    {
                        SeriesId = g.Key,
                        Completed = g.Select(x => x.EpisodeId).Distinct().Count(),
                        CompletedAt = g.Max(x => x.WatchedAt)
                    })
                    .ToList();

                if (perSeries.Count > 0)
                {
                    var candidateIds = perSeries.Select(x => x.SeriesId).ToList();
                    var totals = await _episodeRepository
                        .GetAll(e => candidateIds.Contains(e.Season.SeriesId))
                        .GroupBy(e => e.Season.SeriesId)
                        .Select(g => new { SeriesId = g.Key, Total = g.Count() })
                        .ToListAsync();
                    var totalLookup = totals.ToDictionary(x => x.SeriesId, x => x.Total);

                    var completedSeries = perSeries
                        .Where(x => totalLookup.TryGetValue(x.SeriesId, out var t) && t > 0 && x.Completed == t)
                        .Where(x => x.CompletedAt >= start && x.CompletedAt < end)
                        .ToList();

                    if (completedSeries.Count > 0)
                    {
                        var infoIds = completedSeries.Select(x => x.SeriesId).ToList();
                        var info = await _seriesRepository
                            .GetAll(s => infoIds.Contains(s.Id))
                            .Select(s => new { s.Id, s.Title, s.PosterUrl, s.ImdbRating })
                            .ToListAsync();
                        var infoLookup = info.ToDictionary(s => s.Id);

                        foreach (var cs in completedSeries)
                        {
                            if (!infoLookup.TryGetValue(cs.SeriesId, out var si)) continue;
                            items.Add(new CompletedItemDto(
                                "Series", cs.SeriesId, si.Title, si.PosterUrl, cs.CompletedAt, si.ImdbRating,
                                seriesRatingLookup.TryGetValue(cs.SeriesId, out var ur) ? ur : (int?)null));
                        }
                    }
                }
            }

            // İstifadəçinin öz reytinqi üzrə süzgəc (1–10): yalnız UserRating == ratingFilter olanlar
            if (ratingFilter.HasValue)
                items = items.Where(x => x.UserRating == ratingFilter.Value).ToList();

            // Sıralama: title | imdb | userRating | recent (default)
            IEnumerable<CompletedItemDto> sorted = sortBy?.ToLower() switch
            {
                "title" => items.OrderBy(x => x.Title),
                "imdb" => items.OrderByDescending(x => x.ImdbRating ?? -1).ThenByDescending(x => x.CompletedAt),
                "userrating" => items.OrderByDescending(x => x.UserRating ?? -1).ThenByDescending(x => x.CompletedAt),
                _ => items.OrderByDescending(x => x.CompletedAt),
            };

            return PaginationHelper.ToPaged(sorted.ToList(), page, pageSize);
        }

        // Serial "tamamlanmış" sayılır: istifadəçi həmin serialın BÜTÜN epizodlarını IsCompleted etmişdir.
        // Namizədlər — scope daxilində ən azı bir epizodu baxılmış seriallardır.
        private async Task<int> CalculateSeriesCompletedAsync(Guid userId, List<Guid> watchedSeriesIds)
        {
            if (watchedSeriesIds.Count == 0)
                return 0;

            var episodeTotals = await _episodeRepository
                .GetAll(e => watchedSeriesIds.Contains(e.Season.SeriesId))
                .GroupBy(e => e.Season.SeriesId)
                .Select(g => new { SeriesId = g.Key, Total = g.Count() })
                .ToListAsync();

            // (UserId, EpisodeId) unikal indeksli olduğundan hər epizod üçün ən çox 1 sətir var → Count kifayətdir
            var userCompleted = await _watchHistoryRepository
                .GetAll(w => w.UserId == userId
                             && w.IsCompleted
                             && w.EpisodeId != null
                             && watchedSeriesIds.Contains(w.Episode!.Season.SeriesId))
                .GroupBy(w => w.Episode!.Season.SeriesId)
                .Select(g => new { SeriesId = g.Key, Completed = g.Count() })
                .ToListAsync();

            var completedLookup = userCompleted.ToDictionary(x => x.SeriesId, x => x.Completed);

            return episodeTotals.Count(t =>
                t.Total > 0
                && completedLookup.TryGetValue(t.SeriesId, out var done)
                && done == t.Total);
        }

        private async Task<List<GenreBreakdownItemDto>> CalculateGenreBreakdownAsync(
            IQueryable<WatchHistory> filmQuery, List<Guid> watchedSeriesIds)
        {
            var filmGenres = await filmQuery
                .SelectMany(w => w.Film!.FilmCategories)
                .GroupBy(fc => fc.Category.Name)
                .Select(g => new { Name = g.Key, Count = g.Count() })
                .ToListAsync();

            // Boş siyahı ilə Contains → EF boş nəticə qaytarır (WHERE 1=0)
            var seriesGenres = await _seriesRepository
                .GetAll(s => watchedSeriesIds.Contains(s.Id))
                .SelectMany(s => s.SeriesCategories)
                .GroupBy(sc => sc.Category.Name)
                .Select(g => new { Name = g.Key, Count = g.Count() })
                .ToListAsync();

            var merged = filmGenres
                .Concat(seriesGenres)
                .GroupBy(x => x.Name)
                .Select(g => new { Name = g.Key, Count = g.Sum(x => x.Count) })
                .ToList();

            var totalCount = merged.Sum(x => x.Count);
            if (totalCount == 0)
                return new List<GenreBreakdownItemDto>();

            return merged
                .Select(x => new GenreBreakdownItemDto(
                    x.Name,
                    x.Count,
                    Math.Round((double)x.Count / totalCount * 100, 1)))
                .OrderByDescending(x => x.Count)
                .ToList();
        }

        private async Task<TopActorDto?> CalculateTopActorAsync(
            IQueryable<WatchHistory> filmQuery, List<Guid> watchedSeriesIds)
        {
            var filmActors = await filmQuery
                .SelectMany(w => w.Film!.FilmCasts)
                .GroupBy(fc => new { fc.ActorId, fc.Actor.FullName, fc.Actor.PhotoUrl })
                .Select(g => new { g.Key.ActorId, g.Key.FullName, g.Key.PhotoUrl, Count = g.Count() })
                .ToListAsync();

            var seriesActors = await _seriesRepository
                .GetAll(s => watchedSeriesIds.Contains(s.Id))
                .SelectMany(s => s.SeriesCasts)
                .GroupBy(sc => new { sc.ActorId, sc.Actor.FullName, sc.Actor.PhotoUrl })
                .Select(g => new { g.Key.ActorId, g.Key.FullName, g.Key.PhotoUrl, Count = g.Count() })
                .ToListAsync();

            var top = filmActors.Concat(seriesActors)
                .GroupBy(x => new { x.ActorId, x.FullName, x.PhotoUrl })
                .Select(g => new TopActorDto(
                    g.Key.ActorId,
                    g.Key.FullName,
                    g.Key.PhotoUrl,
                    g.Sum(x => x.Count)))
                .OrderByDescending(x => x.AppearanceCount)
                .FirstOrDefault();

            return top;
        }

        private async Task<MostWatchedCountryDto?> CalculateMostWatchedCountryAsync(
            IQueryable<WatchHistory> filmQuery, List<Guid> watchedSeriesIds)
        {
            var filmCountries = await filmQuery
                .GroupBy(w => w.Film!.Country.Name)
                .Select(g => new { Name = g.Key, Count = g.Count() })
                .ToListAsync();

            // Boş siyahı ilə Contains → EF boş nəticə qaytarır (WHERE 1=0)
            var seriesCountries = await _seriesRepository
                .GetAll(s => watchedSeriesIds.Contains(s.Id))
                .GroupBy(s => s.Country.Name)
                .Select(g => new { Name = g.Key, Count = g.Count() })
                .ToListAsync();

            var top = filmCountries
                .Concat(seriesCountries)
                .GroupBy(x => x.Name)
                .Select(g => new MostWatchedCountryDto(g.Key, g.Sum(x => x.Count)))
                .OrderByDescending(x => x.Count)
                .FirstOrDefault();

            return top;
        }

        private async Task<RatingStyleDto?> CalculateRatingStyleAsync(Guid userId, DateTime start, DateTime end)
        {
            var userAverage = await _reviewRepository
                .GetAll(r => r.UserId == userId && r.Rating != null
                             && r.CreatedAt >= start && r.CreatedAt < end)
                .AverageAsync(r => (double?)r.Rating!.Value);

            if (userAverage == null)
                return null;

            return new RatingStyleDto(Math.Round(userAverage.Value, 1));
        }

        // MostRewatched = ən çox təkrar baxılmış tək başlıq (film və ya serial), WatchCount ≥ 2.
        // Film üçün: WatchCount (hər (user, film) üçün tək sətir). Serial üçün: həmin serialın baxılmış
        // epizodları arasında ən yüksək WatchCount ("davamlı təkrar baxılan şou" proxy-si).
        private async Task<MostRewatchedDto?> CalculateMostRewatchedAsync(
            IQueryable<WatchHistory> filmQuery, IQueryable<WatchHistory> episodeQuery)
        {
            var topFilm = await filmQuery
                .GroupBy(w => new { w.FilmId, w.Film!.Title, w.Film.PosterUrl })
                .Select(g => new { g.Key.FilmId, g.Key.Title, g.Key.PosterUrl, WatchCount = g.Max(x => x.WatchCount) })
                .OrderByDescending(x => x.WatchCount)
                .FirstOrDefaultAsync();

            var topSeries = await episodeQuery
                .GroupBy(w => w.Episode!.Season.SeriesId)
                .Select(g => new { SeriesId = g.Key, WatchCount = g.Max(x => x.WatchCount) })
                .OrderByDescending(x => x.WatchCount)
                .FirstOrDefaultAsync();

            MostRewatchedDto? filmDto = topFilm?.FilmId != null
                ? new MostRewatchedDto("Film", topFilm.FilmId.Value, topFilm.Title, topFilm.PosterUrl, topFilm.WatchCount)
                : null;

            MostRewatchedDto? seriesDto = null;
            if (topSeries != null)
            {
                var series = await _seriesRepository
                    .GetAll(s => s.Id == topSeries.SeriesId)
                    .Select(s => new { s.Title, s.PosterUrl })
                    .FirstOrDefaultAsync();
                if (series != null)
                    seriesDto = new MostRewatchedDto("Series", topSeries.SeriesId, series.Title, series.PosterUrl, topSeries.WatchCount);
            }

            // Yüksək WatchCount-lu başlığı seç; yalnız ≥ 2 dəfə baxılıbsa "rewatch" sayılır.
            var best = new[] { filmDto, seriesDto }
                .Where(d => d != null)
                .OrderByDescending(d => d!.WatchCount)
                .FirstOrDefault();

            return best != null && best.WatchCount >= 2 ? best : null;
        }

        // MostActiveDay = scope pəncərəsi daxilində baxış tarixçəsi (bütün sətirlər) həftənin gününə görə
        // qruplaşdırılır, ən çox olanı seçilir. WatchedAt UTC saxlanılır → DayOfWeek yaddaşda hesablanır
        // (SQL DATEPART/DATEFIRST tərcümə tələlərindən qaçmaq üçün tarixləri çəkib C#-də qruplaşdırırıq).
        private async Task<MostActiveDayDto?> CalculateMostActiveDayAsync(IQueryable<WatchHistory> baseQuery)
        {
            var watchedAt = await baseQuery.Select(w => w.WatchedAt).ToListAsync();
            if (watchedAt.Count == 0)
                return null;

            var top = watchedAt
                .GroupBy(d => d.DayOfWeek)
                .Select(g => new { Day = g.Key, Count = g.Count() })
                .OrderByDescending(x => x.Count)
                .ThenBy(x => x.Day) // determinism on ties
                .First();

            var percentage = Math.Round((double)top.Count / watchedAt.Count * 100, 0);
            return new MostActiveDayDto(top.Day.ToString(), top.Count, percentage);
        }

        // Maps a scope string to the [start, end) UTC window every period-scoped stat query filters by.
        // All windows are UTC to match how WatchedAt/CreatedAt are stored (DateTime.UtcNow on write).
        private static (DateTime start, DateTime end, string scope, int? year) ResolveRange(string scope, int? year)
        {
            var nowUtc = DateTime.UtcNow;

            if (string.Equals(scope, "lifetime", StringComparison.OrdinalIgnoreCase))
                return (DateTime.MinValue, DateTime.MaxValue, "lifetime", null);

            if (string.Equals(scope, "week", StringComparison.OrdinalIgnoreCase))
            {
                // Monday-start week (ISO convention; the app defines no other week anchor).
                var today = nowUtc.Date; // 00:00 UTC today
                var daysSinceMonday = ((int)today.DayOfWeek + 6) % 7; // Mon=0, Tue=1 … Sun=6
                var startW = DateTime.SpecifyKind(today.AddDays(-daysSinceMonday), DateTimeKind.Utc);
                return (startW, startW.AddDays(7), "week", null);
            }

            if (string.Equals(scope, "month", StringComparison.OrdinalIgnoreCase))
            {
                // Current calendar month.
                var startM = new DateTime(nowUtc.Year, nowUtc.Month, 1, 0, 0, 0, DateTimeKind.Utc);
                return (startM, startM.AddMonths(1), "month", null);
            }

            // Default: year
            var y = year ?? nowUtc.Year;
            var start = new DateTime(y, 1, 1, 0, 0, 0, DateTimeKind.Utc);
            var end = start.AddYears(1);
            return (start, end, "year", y);
        }
    }
}
