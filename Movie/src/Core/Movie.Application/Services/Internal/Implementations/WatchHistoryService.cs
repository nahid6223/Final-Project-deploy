using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Movie.Application.Common;
using Movie.Application.Dtos.Notification;
using Movie.Application.Dtos.WatchHistory;
using Movie.Application.Services.External.Interfaces;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Content;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class WatchHistoryService : IWatchHistoryService
    {
        private readonly IWatchHistoryRepository _watchHistoryRepository;
        private readonly IEpisodeRepository _episodeRepository;
        private readonly IFilmRepository _filmRepository;
        private readonly ICacheService _cache;
        private readonly IQuestService _questService;
        private readonly UserManager<AppUser> _userManager;
        private readonly INotificationService _notificationService;

        public WatchHistoryService(IWatchHistoryRepository watchHistoryRepository, IEpisodeRepository episodeRepository, IFilmRepository filmRepository, ICacheService cache, IQuestService questService, UserManager<AppUser> userManager, INotificationService notificationService)
        {
            _watchHistoryRepository = watchHistoryRepository;
            _episodeRepository = episodeRepository;
            _filmRepository = filmRepository;
            _cache = cache;
            _questService = questService;
            _userManager = userManager;
            _notificationService = notificationService;
        }

        // A completion may satisfy watch-derived quests (films watched, series completed, countries
        // unlocked, this week's Weekly Vote winner). Each Evaluate call is a no-op when nothing new is
        // satisfied and never throws, so it's safe to fire all four on any "mark watched" path.
        private async Task EvaluateWatchQuestsAsync(Guid userId)
        {
            await _questService.EvaluateAsync(userId, QuestTriggerType.FilmsWatched);
            await _questService.EvaluateAsync(userId, QuestTriggerType.SeriesCompleted);
            await _questService.EvaluateAsync(userId, QuestTriggerType.CountriesUnlocked);
            await _questService.EvaluateAsync(userId, QuestTriggerType.WeeklyWinnerWatch);
        }

        // The daily-watch STREAK counter (earn side). Called on every "mark completed" event (film or
        // episode). Idempotent per UTC day, so finishing multiple titles the same day counts once.
        //
        // Date convention is UTC-midnight (DateTime.UtcNow.Date), matching StreakJobService.CheckStreaksAsync
        // exactly so the earn side and the reset side never disagree on what "today"/"yesterday" mean:
        //   - last watch was TODAY      → no-op (already counted today; no double-increment)
        //   - last watch was YESTERDAY  → consecutive day, CurrentStreak += 1
        //   - otherwise (older / null)  → streak broken or first-ever, CurrentStreak = 1
        // LongestStreak trails the running max. LastWatchDate is stored as the date (midnight UTC), same
        // as the value the reset job writes. This method only ever RAISES a streak — the reset job owns
        // dropping it, so the two don't fight.
        private async Task RegisterStreakActivityAsync(Guid userId)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null) return;

            var today = DateTime.UtcNow.Date;
            var yesterday = today.AddDays(-1);
            var lastWatchDay = user.LastWatchDate?.Date;

            if (lastWatchDay == today)
                return; // already counted today

            user.CurrentStreak = lastWatchDay == yesterday ? user.CurrentStreak + 1 : 1;
            user.LastWatchDate = today;
            if (user.CurrentStreak > user.LongestStreak)
                user.LongestStreak = user.CurrentStreak;

            await _userManager.UpdateAsync(user);
        }

        // "Country unlocked" notification (earn side). Call AFTER the completing write commits and ONLY
        // when the write genuinely transitioned a row INTO completed (a brand-new completion) — not on a
        // re-save of an already-completed row — otherwise the count below would re-fire for the same title.
        //
        // A country is "newly unlocked" the first time the user has ANY completed watch from it. We resolve
        // the country from the just-completed content (Film.CountryId, or Episode→Season→Series.CountryId),
        // then count the user's completed rows from that country: exactly 1 means the row we just committed
        // is their first, so this completion unlocked the country. Every later completion from the same
        // country sees count > 1 and stays silent, so the notification fires at most once per country.
        //
        // The DB notification is always written; IsNotificationAllowedAsync (NotifyCountryUnlocked) gates
        // only the live SignalR push — no preference check is needed here.
        private async Task NotifyCountryUnlockedAsync(Guid userId, Guid? filmId, Guid? episodeId)
        {
            Guid countryId;
            string countryName;

            if (filmId != null)
            {
                var film = await _filmRepository.GetByIdAsync(
                    filmId.Value, include: q => q.Include(f => f.Country));
                if (film?.Country == null) return;
                countryId = film.CountryId;
                countryName = film.Country.Name;
            }
            else if (episodeId != null)
            {
                var episode = await _episodeRepository.GetByIdAsync(
                    episodeId.Value,
                    include: q => q.Include(e => e.Season).ThenInclude(s => s.Series).ThenInclude(s => s.Country));
                var series = episode?.Season?.Series;
                if (series?.Country == null) return;
                countryId = series.CountryId;
                countryName = series.Country.Name;
            }
            else return;

            // Count the user's completed watches whose content resolves to this country (films by
            // Film.CountryId, episodes by their Series.CountryId). Includes the row we just committed.
            var completedFromCountry = await _watchHistoryRepository.CountAsync(w =>
                w.UserId == userId && w.IsCompleted &&
                ((w.Film != null && w.Film.CountryId == countryId) ||
                 (w.Episode != null && w.Episode.Season.Series.CountryId == countryId)));

            if (completedFromCountry != 1) return; // not the first — already unlocked, stay silent

            await _notificationService.CreateAsync(new CreateNotificationDto(
                userId,
                NotificationType.CountryUnlocked,
                "New country unlocked!",
                $"You've unlocked {countryName} on the map.",
                "/map",
                countryId));
        }

        // A film/series is marked (un)watched → the per-user "Unwatched only" Discover listings for
        // both Films and Series are now stale. The version counter is global per entity, so this one
        // call invalidates every cached listing at once (acceptable churn at current scale). Keep this
        // in sync with the write paths in FilmService/SeriesService that also bump these versions.
        private async Task InvalidateWatchedListingsAsync()
        {
            await _cache.BumpVersionAsync(CacheEntities.Films);
            await _cache.BumpVersionAsync(CacheEntities.Series);
        }

        public async Task<List<GetWatchHistoryDto>> GetUserHistoryAsync(Guid userId)
        {
            var histories = await _watchHistoryRepository.GetAllAsync(
                predicate: w => w.UserId == userId,
                include: q => q.Include(w => w.Film).Include(w => w.Episode).ThenInclude(e => e!.Season));

            return histories.Select(MapToDto).ToList();
        }

        public async Task<GetWatchHistoryDto> CreateOrUpdateAsync(Guid userId, CreateWatchHistoryDto dto)
        {
            // Qayda 1: FilmId/EpisodeId-dən yalnız biri dolu olmalıdır
            if (dto.FilmId == null && dto.EpisodeId == null)
                throw new InvalidOperationException("FilmId və ya EpisodeId-dən biri mütləq göndərilməlidir.");

            if (dto.FilmId != null && dto.EpisodeId != null)
                throw new InvalidOperationException("FilmId və EpisodeId eyni anda göndərilə bilməz.");

            // Can't record a watch for a title that hasn't been released yet. For an episode
            // the gate is the parent Series' release date (Episode → Season → Series).
            if (dto.FilmId != null)
            {
                var film = await _filmRepository.GetByIdAsync(dto.FilmId.Value);
                if (film != null && film.ReleaseDate > DateTime.UtcNow)
                    throw new InvalidOperationException("This content has not been released yet.");
            }
            else if (dto.EpisodeId != null)
            {
                var episode = await _episodeRepository.GetByIdAsync(
                    dto.EpisodeId.Value,
                    include: q => q.Include(e => e.Season).ThenInclude(s => s.Series));
                if (episode?.Season?.Series != null && episode.Season.Series.ReleaseDate > DateTime.UtcNow)
                    throw new InvalidOperationException("This content has not been released yet.");
            }

            // Qayda 2: Mövcud qeyd varsa, yenilə (yeni sətir yaratma)
            WatchHistory? existing;

            if (dto.FilmId != null)
            {
                existing = await _watchHistoryRepository.GetAsync(
                    w => w.UserId == userId && w.FilmId == dto.FilmId,
                    enableTracking: true);
            }
            else
            {
                existing = await _watchHistoryRepository.GetAsync(
                    w => w.UserId == userId && w.EpisodeId == dto.EpisodeId,
                    enableTracking: true);
            }

            Guid watchHistoryId;

            // Capture the pre-write completed state so we can tell a brand-new completion (false→true,
            // or a first-ever row) apart from a re-save of an already-completed row. Only a genuine
            // transition into completed may unlock a country.
            var wasCompleted = existing?.IsCompleted ?? false;

            if (existing != null)
            {
                existing.ProgressMinutes = dto.ProgressMinutes;
                existing.IsCompleted = dto.IsCompleted;
                existing.WatchCount = dto.WatchCount; // dəyəri əvəz et (üstünə gəlmə)
                existing.WatchedAt = DateTime.UtcNow;

                _watchHistoryRepository.Update(existing);
                await _watchHistoryRepository.SaveChangesAsync();

                watchHistoryId = existing.Id;
            }
            else
            {
                var watchHistory = new WatchHistory
                {
                    UserId = userId,
                    FilmId = dto.FilmId,
                    EpisodeId = dto.EpisodeId,
                    ProgressMinutes = dto.ProgressMinutes,
                    IsCompleted = dto.IsCompleted,
                    WatchCount = dto.WatchCount,
                    WatchedAt = DateTime.UtcNow
                };

                await _watchHistoryRepository.AddAsync(watchHistory);
                await _watchHistoryRepository.SaveChangesAsync();

                watchHistoryId = watchHistory.Id;
            }

            // Completed-set dəyişdi → "Unwatched only" Discover listelərini etibarsız et.
            await InvalidateWatchedListingsAsync();

            if (dto.IsCompleted)
            {
                await RegisterStreakActivityAsync(userId);
                await EvaluateWatchQuestsAsync(userId);

                // Only a genuine false→true transition can unlock a country; a re-save of an
                // already-completed title must not re-fire the notification.
                if (!wasCompleted)
                    await NotifyCountryUnlockedAsync(userId, dto.FilmId, dto.EpisodeId);
            }

            // Film/Episode ilə birlikdə yenidən yükləyirik ki, MapToDto düzgün Title göstərsin
            var result = await _watchHistoryRepository.GetByIdAsync(
                watchHistoryId,
                include: q => q.Include(w => w.Film).Include(w => w.Episode).ThenInclude(e => e!.Season));

            return MapToDto(result!);
        }

        // Səssiz oxutma mövqeyi saxlama — yalnız PositionSeconds yenilənir/yaradılır.
        // IsCompleted / WatchCount HEÇ VAXT dəyişdirilmir.
        public async Task SaveProgressAsync(Guid userId, SaveProgressDto dto)
        {
            if (dto.FilmId == null && dto.EpisodeId == null)
                throw new InvalidOperationException("FilmId və ya EpisodeId-dən biri mütləq göndərilməlidir.");

            if (dto.FilmId != null && dto.EpisodeId != null)
                throw new InvalidOperationException("FilmId və EpisodeId eyni anda göndərilə bilməz.");

            var existing = dto.FilmId != null
                ? await _watchHistoryRepository.GetAsync(
                    w => w.UserId == userId && w.FilmId == dto.FilmId, enableTracking: true)
                : await _watchHistoryRepository.GetAsync(
                    w => w.UserId == userId && w.EpisodeId == dto.EpisodeId, enableTracking: true);

            if (existing != null)
            {
                existing.PositionSeconds = dto.PositionSeconds;
                existing.WatchedAt = DateTime.UtcNow; // "ən son aktiv" sıralaması üçün
                _watchHistoryRepository.Update(existing);
            }
            else
            {
                await _watchHistoryRepository.AddAsync(new WatchHistory
                {
                    UserId = userId,
                    FilmId = dto.FilmId,
                    EpisodeId = dto.EpisodeId,
                    PositionSeconds = dto.PositionSeconds,
                    IsCompleted = false,
                    WatchedAt = DateTime.UtcNow
                });
            }

            await _watchHistoryRepository.SaveChangesAsync();
        }

        // "Watched" işarəsini geri al: IsCompleted=false + WatchCount=0. Sətir və PositionSeconds saxlanılır
        // ki, davam etdirmə/Continue Watching düzgün işləsin.
        public async Task UnwatchAsync(Guid userId, UnwatchDto dto)
        {
            if (dto.FilmId == null && dto.EpisodeId == null)
                throw new InvalidOperationException("FilmId və ya EpisodeId-dən biri mütləq göndərilməlidir.");

            if (dto.FilmId != null && dto.EpisodeId != null)
                throw new InvalidOperationException("FilmId və EpisodeId eyni anda göndərilə bilməz.");

            var existing = dto.FilmId != null
                ? await _watchHistoryRepository.GetAsync(
                    w => w.UserId == userId && w.FilmId == dto.FilmId, enableTracking: true)
                : await _watchHistoryRepository.GetAsync(
                    w => w.UserId == userId && w.EpisodeId == dto.EpisodeId, enableTracking: true);

            // Qeyd yoxdursa geri alınacaq bir şey yoxdur — sükutla keç
            if (existing == null || !existing.IsCompleted)
                return;

            existing.IsCompleted = false;
            existing.WatchCount = 0; // dropdown yenidən gizlənsin (heç baxılmamış kimi)
            // PositionSeconds toxunulmur

            _watchHistoryRepository.Update(existing);
            await _watchHistoryRepository.SaveChangesAsync();

            // Completed-set dəyişdi → "Unwatched only" Discover listelərini etibarsız et.
            await InvalidateWatchedListingsAsync();
        }

        // ---- Episode-level watch tracking (series detail UI) ------------------------------------

        // Flip a single episode's IsCompleted for the user (upsert). Watched sets WatchCount>=1 and
        // ProgressMinutes=runtime; unwatch keeps the row (WatchCount=0, PositionSeconds untouched),
        // matching UnwatchAsync semantics so playback resume still works.
        public async Task<bool> ToggleEpisodeAsync(Guid userId, Guid episodeId)
        {
            var episode = await _episodeRepository.GetByIdAsync(episodeId);
            if (episode == null) throw new KeyNotFoundException("Epizod tapılmadı.");

            var existing = await _watchHistoryRepository.GetAsync(
                w => w.UserId == userId && w.EpisodeId == episodeId, enableTracking: true);

            var newState = !(existing?.IsCompleted ?? false);
            ApplyEpisodeState(existing, userId, episode, newState, out var toAdd);
            if (toAdd != null) await _watchHistoryRepository.AddAsync(toAdd);
            await _watchHistoryRepository.SaveChangesAsync();

            // Completed-set dəyişdi → "Unwatched only" Discover listelərini etibarsız et.
            await InvalidateWatchedListingsAsync();

            if (newState)
            {
                await RegisterStreakActivityAsync(userId);
                await EvaluateWatchQuestsAsync(userId);
                // A toggle to watched is always a false→true transition, so no extra guard is needed.
                await NotifyCountryUnlockedAsync(userId, null, episodeId);
            }
            return newState;
        }

        public Task<BulkWatchStateDto> SetSeasonWatchedAsync(Guid userId, Guid seasonId, bool watched) =>
            BulkSetWatchedAsync(userId, e => e.SeasonId == seasonId, watched);

        public Task<BulkWatchStateDto> SetSeriesWatchedAsync(Guid userId, Guid seriesId, bool watched) =>
            BulkSetWatchedAsync(userId, e => e.Season.SeriesId == seriesId, watched);

        public async Task<BulkWatchStateDto> GetSeriesWatchStateAsync(Guid userId, Guid seriesId)
        {
            var episodeIds = (await _episodeRepository.GetAllAsync(e => e.Season.SeriesId == seriesId))
                .Select(e => e.Id).ToList();
            if (episodeIds.Count == 0) return new BulkWatchStateDto(0, 0);

            var watched = await _watchHistoryRepository.CountAsync(
                w => w.UserId == userId && w.EpisodeId != null
                     && episodeIds.Contains(w.EpisodeId.Value) && w.IsCompleted);

            return new BulkWatchStateDto(episodeIds.Count, watched);
        }

        // Bulk upsert every episode matching `predicate` to the target watched state in ONE round of
        // writes (two reads: the episodes, then the user's existing rows for those episodes).
        private async Task<BulkWatchStateDto> BulkSetWatchedAsync(
            Guid userId, System.Linq.Expressions.Expression<Func<Episode, bool>> predicate, bool watched)
        {
            var episodes = await _episodeRepository.GetAllAsync(predicate);
            if (episodes.Count == 0) return new BulkWatchStateDto(0, 0);

            var epIds = episodes.Select(e => e.Id).ToList();
            var existing = await _watchHistoryRepository.GetAllAsync(
                w => w.UserId == userId && w.EpisodeId != null && epIds.Contains(w.EpisodeId.Value),
                enableTracking: true);
            var byEpisode = existing.ToDictionary(w => w.EpisodeId!.Value);

            var toAdd = new List<WatchHistory>();
            foreach (var episode in episodes)
            {
                byEpisode.TryGetValue(episode.Id, out var row);
                ApplyEpisodeState(row, userId, episode, watched, out var add);
                if (add != null) toAdd.Add(add);
            }

            if (toAdd.Count > 0) await _watchHistoryRepository.AddRangeAsync(toAdd);
            await _watchHistoryRepository.SaveChangesAsync();

            // Completed-set dəyişdi → "Unwatched only" Discover listelərini etibarsız et.
            await InvalidateWatchedListingsAsync();

            if (watched)
            {
                await RegisterStreakActivityAsync(userId);
                await EvaluateWatchQuestsAsync(userId);
            }

            return new BulkWatchStateDto(epIds.Count, watched ? epIds.Count : 0);
        }

        // Apply a target watched state to an episode's history row. When the row doesn't exist yet:
        // marking watched produces a new row (returned via `toAdd`); unwatching is a no-op.
        private static void ApplyEpisodeState(
            WatchHistory? existing, Guid userId, Episode episode, bool watched, out WatchHistory? toAdd)
        {
            toAdd = null;
            if (existing != null)
            {
                existing.IsCompleted = watched;
                existing.WatchCount = watched ? Math.Max(1, existing.WatchCount) : 0;
                if (watched)
                {
                    existing.ProgressMinutes = episode.DurationMinutes;
                    existing.WatchedAt = DateTime.UtcNow;
                }
                // PositionSeconds is left untouched so playback resume survives an unwatch.
            }
            else if (watched)
            {
                toAdd = new WatchHistory
                {
                    UserId = userId,
                    EpisodeId = episode.Id,
                    IsCompleted = true,
                    WatchCount = 1,
                    ProgressMinutes = episode.DurationMinutes,
                    WatchedAt = DateTime.UtcNow
                };
            }
        }

        public async Task<int> GetTotalWatchedMinutesAsync(Guid userId)
        {
            var completedHistories = await _watchHistoryRepository.GetAllAsync(
                predicate: w => w.UserId == userId && w.IsCompleted,
                include: q => q.Include(w => w.Film).Include(w => w.Episode));

            return completedHistories.Sum(w => w.Film?.DurationMinutes ?? w.Episode?.DurationMinutes ?? 0);
        }

        // Distinct UTC calendar dates (yyyy-MM-dd) on which the user completed at least one film/episode.
        // Powers the /streak page's calendar. Two modes:
        //   - explicit [from, to] (both inclusive)  → an arbitrary window, e.g. a calendar month;
        //   - otherwise                             → the last `days` days, inclusive of today.
        // Same UTC-midnight convention as the streak counter (RegisterStreakActivityAsync) so a "lit" day
        // lines up with a day that could have earned/kept the streak.
        public async Task<List<string>> GetWatchedDatesAsync(Guid userId, int days, DateTime? from = null, DateTime? to = null)
        {
            DateTime sinceInclusive, untilInclusive;
            if (from.HasValue && to.HasValue)
            {
                sinceInclusive = from.Value.Date;
                untilInclusive = to.Value.Date;
                if (untilInclusive < sinceInclusive) return new List<string>();
                // Guard against an over-wide window (a month view never needs more than ~a year).
                if ((untilInclusive - sinceInclusive).TotalDays > 366) sinceInclusive = untilInclusive.AddDays(-366);
            }
            else
            {
                if (days < 1) days = 1;
                if (days > 366) days = 366;
                untilInclusive = DateTime.UtcNow.Date;
                sinceInclusive = untilInclusive.AddDays(-(days - 1));
            }

            var untilExclusive = untilInclusive.AddDays(1);
            var rows = await _watchHistoryRepository.GetAllAsync(
                predicate: w => w.UserId == userId && w.IsCompleted
                                && w.WatchedAt >= sinceInclusive && w.WatchedAt < untilExclusive);

            return rows
                .Select(w => w.WatchedAt.Date)
                .Distinct()
                .OrderBy(d => d)
                .Select(d => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture))
                .ToList();
        }

        // Titles (films + episodes) the user completed on a specific UTC day. Fetched lazily when a lit
        // day in the /streak calendar is clicked — most days are never clicked, so this stays off the
        // month-range payload. Same UTC-midnight [dayStart, dayStart+1) window as the streak logic.
        public async Task<List<WatchedTitleDto>> GetWatchedOnAsync(Guid userId, DateTime date)
        {
            var dayStart = date.Date;
            var dayEnd = dayStart.AddDays(1);

            var rows = await _watchHistoryRepository.GetAllAsync(
                predicate: w => w.UserId == userId && w.IsCompleted
                                && w.WatchedAt >= dayStart && w.WatchedAt < dayEnd,
                include: q => q
                    .Include(w => w.Film)
                    .Include(w => w.Episode).ThenInclude(e => e!.Season).ThenInclude(s => s.Series));

            return rows
                .OrderBy(w => w.WatchedAt)
                .Select(w => w.FilmId != null
                    ? new WatchedTitleDto("film", w.FilmId.Value, w.Film!.Title, w.Film.PosterUrl, null, null, null)
                    : new WatchedTitleDto("episode", w.EpisodeId!.Value, w.Episode!.Title,
                        w.Episode.Season.Series.PosterUrl, w.Episode.Season.Series.Title,
                        w.Episode.Season.SeasonNumber, w.Episode.EpisodeNumber))
                .ToList();
        }

        public async Task<WatchSummaryDto> GetWatchSummaryAsync(Guid userId)
        {
            var completedHistories = await _watchHistoryRepository.GetAllAsync(
                predicate: w => w.UserId == userId && w.IsCompleted,
                include: q => q
                    .Include(w => w.Film)
                    .Include(w => w.Episode)
                        .ThenInclude(e => e!.Season));

            var totalFilmsWatched = completedHistories
                .Where(w => w.FilmId != null)
                .Select(w => w.FilmId)
                .Distinct()
                .Count();

            var totalEpisodesWatched = completedHistories
                .Where(w => w.EpisodeId != null)
                .Select(w => w.EpisodeId)
                .Distinct()
                .Count();

            var totalSeriesWatched = completedHistories
                .Where(w => w.Episode?.Season != null)
                .Select(w => w.Episode!.Season.SeriesId)
                .Distinct()
                .Count();

            var totalWatchedMinutes = completedHistories
                .Sum(w => w.Film?.DurationMinutes ?? w.Episode?.DurationMinutes ?? 0);

            return new WatchSummaryDto(
                totalFilmsWatched,
                totalEpisodesWatched,
                totalSeriesWatched,
                totalWatchedMinutes
            );
        }

        public async Task<List<ContinueWatchingDto>> GetContinueWatchingAsync(Guid userId, int take = 20)
        {
            // Each entry carries its own sort key (last-active timestamp). Films and series are
            // computed separately, then merged and ordered by most-recent — the same ordering the
            // film-only shelf used before series support was added.
            var entries = new List<(ContinueWatchingDto Dto, DateTime WatchedAt)>();

            // ---- Films: UNCHANGED — a saved mid-film position that isn't completed yet. ----
            var filmHistories = await _watchHistoryRepository.GetAllAsync(
                predicate: w => w.UserId == userId && w.FilmId != null && !w.IsCompleted && w.PositionSeconds > 0,
                include: q => q.Include(w => w.Film));

            foreach (var w in filmHistories
                .Where(w => w.Film != null)
                .GroupBy(w => w.FilmId!.Value)
                .Select(g => g.OrderByDescending(x => x.WatchedAt).First()))
            {
                var duration = w.Film!.DurationMinutes;
                var pct = duration > 0 ? Math.Round((double)w.ProgressMinutes / duration * 100, 1) : 0;
                entries.Add((new ContinueWatchingDto(
                    w.Film.Id, "Film", w.Film.Title, w.Film.PosterUrl,
                    null, null, null, null,
                    w.ProgressMinutes, duration, pct, w.PositionSeconds, w.WatchedAt), w.WatchedAt));
            }

            // ---- Series: any series the user has started (>=1 episode) but not fully completed. ----
            var epHistories = await _watchHistoryRepository.GetAllAsync(
                predicate: w => w.UserId == userId && w.EpisodeId != null,
                include: q => q
                    .Include(w => w.Episode)
                        .ThenInclude(e => e!.Season)
                            .ThenInclude(s => s.Series));

            var bySeries = epHistories
                .Where(w => w.Episode?.Season?.Series != null)
                .GroupBy(w => w.Episode!.Season.SeriesId)
                .ToList();

            var seriesIds = bySeries.Select(g => g.Key).ToList();

            // All episodes of the involved series in ONE query — needed for the total count and to
            // order episodes for "next unwatched" resume.
            var allEpisodes = seriesIds.Count == 0
                ? new List<Episode>()
                : await _episodeRepository.GetAllAsync(
                    predicate: e => seriesIds.Contains(e.Season.SeriesId),
                    include: q => q.Include(e => e.Season));

            var episodesBySeries = allEpisodes
                .GroupBy(e => e.Season.SeriesId)
                .ToDictionary(
                    g => g.Key,
                    g => g.OrderBy(e => e.Season.SeasonNumber).ThenBy(e => e.EpisodeNumber).ToList());

            foreach (var group in bySeries)
            {
                if (!episodesBySeries.TryGetValue(group.Key, out var ordered) || ordered.Count == 0)
                    continue;

                var rows = group.ToList();
                var completed = rows.Where(w => w.IsCompleted).Select(w => w.EpisodeId!.Value).ToHashSet();
                var inProgress = rows
                    .Where(w => !w.IsCompleted && w.PositionSeconds > 0)
                    .OrderByDescending(w => w.WatchedAt)
                    .FirstOrDefault();

                // Needs at least one started episode; drop the series once every episode is completed.
                if (completed.Count == 0 && inProgress == null) continue;
                if (completed.Count >= ordered.Count) continue;

                Episode? resume;
                int positionSeconds;
                int progressMinutes;

                if (inProgress != null)
                {
                    // Mid-episode: resume THAT episode at its saved position.
                    resume = ordered.FirstOrDefault(e => e.Id == inProgress.EpisodeId) ?? inProgress.Episode;
                    positionSeconds = inProgress.PositionSeconds;
                    progressMinutes = inProgress.ProgressMinutes;
                }
                else
                {
                    // Mark-watched flow: resume the next unwatched episode AFTER the last completed one
                    // (series order); fall back to the earliest unwatched if the finale was the last watched.
                    var lastCompletedIdx = -1;
                    for (var i = ordered.Count - 1; i >= 0; i--)
                        if (completed.Contains(ordered[i].Id)) { lastCompletedIdx = i; break; }

                    resume = ordered.Skip(lastCompletedIdx + 1).FirstOrDefault(e => !completed.Contains(e.Id))
                             ?? ordered.FirstOrDefault(e => !completed.Contains(e.Id));
                    positionSeconds = 0;
                    progressMinutes = 0;
                }

                if (resume == null) continue;

                var series = rows[0].Episode!.Season.Series!;
                var watchedAt = rows.Max(w => w.WatchedAt);
                var duration = resume.DurationMinutes;
                var pct = duration > 0 ? Math.Round((double)progressMinutes / duration * 100, 1) : 0;

                entries.Add((new ContinueWatchingDto(
                    series.Id, "Series", series.Title, series.PosterUrl,
                    resume.Id, resume.Season.SeasonNumber, resume.EpisodeNumber, resume.Title,
                    progressMinutes, duration, pct, positionSeconds, watchedAt), watchedAt));
            }

            return entries
                .OrderByDescending(x => x.WatchedAt)
                .Take(take)
                .Select(x => x.Dto)
                .ToList();
        }

        public async Task<List<GenreStatDto>> GetGenreStatsAsync(Guid userId)
        {
            var completedHistories = await _watchHistoryRepository.GetAllAsync(
                predicate: w => w.UserId == userId && w.IsCompleted,
                include: q => q
                    .Include(w => w.Film)
                        .ThenInclude(f => f!.FilmCategories)
                            .ThenInclude(fc => fc.Category)
                    .Include(w => w.Episode)
                        .ThenInclude(e => e!.Season)
                            .ThenInclude(s => s.Series)
                                .ThenInclude(s => s.SeriesCategories)
                                    .ThenInclude(sc => sc.Category));

            var categoryNames = new List<string>();

            foreach (var history in completedHistories)
            {
                if (history.Film != null)
                {
                    categoryNames.AddRange(
                        history.Film.FilmCategories.Select(fc => fc.Category.Name));
                }
                else if (history.Episode?.Season?.Series != null)
                {
                    categoryNames.AddRange(
                        history.Episode.Season.Series.SeriesCategories.Select(sc => sc.Category.Name));
                }
            }

            return categoryNames
                .GroupBy(name => name)
                .Select(g => new GenreStatDto(g.Key, g.Count()))
                .OrderByDescending(dto => dto.Count)
                .ToList();
        }

        private static GetWatchHistoryDto MapToDto(WatchHistory watchHistory)
        {
            return new GetWatchHistoryDto(
                watchHistory.Id,
                watchHistory.UserId,
                watchHistory.FilmId,
                watchHistory.Film?.Title,
                watchHistory.EpisodeId,
                watchHistory.Episode?.Title,
                watchHistory.WatchedAt,
                watchHistory.ProgressMinutes,
                watchHistory.IsCompleted,
                watchHistory.WatchCount,
                watchHistory.PositionSeconds,
                watchHistory.Episode?.Season?.SeriesId
            );
        }
    }
}
