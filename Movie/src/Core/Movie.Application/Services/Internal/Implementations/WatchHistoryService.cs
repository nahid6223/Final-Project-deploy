using Microsoft.EntityFrameworkCore;
using Movie.Application.Common;
using Movie.Application.Dtos.WatchHistory;
using Movie.Application.Services.External.Interfaces;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Content;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class WatchHistoryService : IWatchHistoryService
    {
        private readonly IWatchHistoryRepository _watchHistoryRepository;
        private readonly IEpisodeRepository _episodeRepository;
        private readonly ICacheService _cache;
        private readonly IQuestService _questService;

        public WatchHistoryService(IWatchHistoryRepository watchHistoryRepository, IEpisodeRepository episodeRepository, ICacheService cache, IQuestService questService)
        {
            _watchHistoryRepository = watchHistoryRepository;
            _episodeRepository = episodeRepository;
            _cache = cache;
            _questService = questService;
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
                include: q => q.Include(w => w.Film).Include(w => w.Episode));

            return histories.Select(MapToDto).ToList();
        }

        public async Task<GetWatchHistoryDto> CreateOrUpdateAsync(Guid userId, CreateWatchHistoryDto dto)
        {
            // Qayda 1: FilmId/EpisodeId-dən yalnız biri dolu olmalıdır
            if (dto.FilmId == null && dto.EpisodeId == null)
                throw new InvalidOperationException("FilmId və ya EpisodeId-dən biri mütləq göndərilməlidir.");

            if (dto.FilmId != null && dto.EpisodeId != null)
                throw new InvalidOperationException("FilmId və EpisodeId eyni anda göndərilə bilməz.");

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
                await EvaluateWatchQuestsAsync(userId);

            // Film/Episode ilə birlikdə yenidən yükləyirik ki, MapToDto düzgün Title göstərsin
            var result = await _watchHistoryRepository.GetByIdAsync(
                watchHistoryId,
                include: q => q.Include(w => w.Film).Include(w => w.Episode));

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
                await EvaluateWatchQuestsAsync(userId);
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
                await EvaluateWatchQuestsAsync(userId);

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
            // Continue Watching = oxutma mövqeyi olan, hələ tamamlanmamış qeydlər
            var histories = await _watchHistoryRepository.GetAllAsync(
                predicate: w => w.UserId == userId && !w.IsCompleted && w.PositionSeconds > 0,
                include: q => q
                    .Include(w => w.Film)
                    .Include(w => w.Episode)
                        .ThenInclude(e => e!.Season)
                            .ThenInclude(s => s.Series));

            var latestPerContent = histories
                .GroupBy(w => w.FilmId != null
                    ? $"F-{w.FilmId}"
                    : $"S-{w.Episode!.Season.SeriesId}")
                .Select(g => g.OrderByDescending(w => w.WatchedAt).First())
                .OrderByDescending(w => w.WatchedAt)
                .Take(take)
                .ToList();

            return latestPerContent.Select(MapToContinueWatchingDto).ToList();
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

        private static ContinueWatchingDto MapToContinueWatchingDto(WatchHistory w)
        {
            if (w.Film != null)
            {
                var percentage = w.Film.DurationMinutes > 0
                    ? Math.Round((double)w.ProgressMinutes / w.Film.DurationMinutes * 100, 1)
                    : 0;

                return new ContinueWatchingDto(
                    w.Film.Id,
                    "Film",
                    w.Film.Title,
                    w.Film.PosterUrl,
                    null,
                    null,
                    null,
                    w.ProgressMinutes,
                    w.Film.DurationMinutes,
                    percentage,
                    w.PositionSeconds,
                    w.WatchedAt
                );
            }

            var episode = w.Episode!;
            var series = episode.Season.Series;
            var episodePercentage = episode.DurationMinutes > 0
                ? Math.Round((double)w.ProgressMinutes / episode.DurationMinutes * 100, 1)
                : 0;

            return new ContinueWatchingDto(
                series.Id,
                "Series",
                series.Title,
                series.PosterUrl,
                episode.Id,
                episode.Season.SeasonNumber,
                episode.EpisodeNumber,
                w.ProgressMinutes,
                episode.DurationMinutes,
                episodePercentage,
                w.PositionSeconds,
                w.WatchedAt
            );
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
                watchHistory.WatchCount
            );
        }
    }
}
