using Microsoft.EntityFrameworkCore;
using Movie.Application.Common;
using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.Series;
using Movie.Application.Services.External.Interfaces;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Content;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class SeriesService : ISeriesService
    {
        private readonly ISeriesRepository _seriesRepository;
        private readonly IWatchHistoryRepository _watchHistoryRepository;
        private readonly ICacheService _cache;

        public SeriesService(ISeriesRepository seriesRepository, IWatchHistoryRepository watchHistoryRepository, ICacheService cache)
        {
            _seriesRepository = seriesRepository;
            _watchHistoryRepository = watchHistoryRepository;
            _cache = cache;
        }

        public async Task<PagedResultDto<GetSeriesDto>> GetAllAsync(Guid? categoryId = null, string? sortBy = null, Guid? countryId = null, double? minRating = null, int page = 1, int pageSize = 25, Guid? userId = null, bool hideWatched = false, string? search = null)
        {
            // "Unwatched only" is a per-user Discover filter — it only kicks in for a signed-in user.
            var applyWatched = hideWatched && userId.HasValue;

            // Normalise the admin title search (null/blank = no filter) so it's used consistently
            // by both the cache key and the query predicate.
            var term = string.IsNullOrWhiteSpace(search) ? null : search.Trim();

            // Unfiltered listing (sort only) = Home page shelf -> 10-min TTL; filtered Discover -> 5-min.
            var isShelf = !categoryId.HasValue && !countryId.HasValue && !minRating.HasValue && !applyWatched && term is null;
            var ttl = isShelf ? TimeSpan.FromMinutes(10) : TimeSpan.FromMinutes(5);

            // The watched filter is user-specific, so its cache key must carry the userId (otherwise one
            // user's "unwatched" list would be served to another). When the filter is off the key is
            // unchanged, so the default listing stays a single cross-user cache entry.
            var cacheKey = $"cat={categoryId}|sort={sortBy?.ToLower()}|country={countryId}|min={minRating}|p={page}|s={pageSize}|hw={(applyWatched ? userId : null)}|q={term?.ToLower()}";

            return await _cache.GetOrSetAsync(CacheEntities.Series, cacheKey, ttl, async () =>
            {
                // A series counts as "watched" once the user has completed at least one of its episodes.
                // Fetch just the distinct watched series ids (a JOIN in SQL; no full history rows loaded).
                var watchedSeriesIds = applyWatched
                    ? await _watchHistoryRepository
                        .GetAll(w => w.UserId == userId!.Value && w.IsCompleted && w.EpisodeId != null)
                        .Select(w => w.Episode!.Season.SeriesId)
                        .Distinct()
                        .ToListAsync()
                    : new List<Guid>();

                var seriesList = await _seriesRepository.GetAllAsync(
                    // filters compose with AND logic; each is skipped when its argument is null
                    predicate: s =>
                        (!categoryId.HasValue || s.SeriesCategories.Any(sc => sc.CategoryId == categoryId.Value)) &&
                        (!countryId.HasValue || s.CountryId == countryId.Value) &&
                        (!minRating.HasValue || (s.ImdbRating ?? 0) >= minRating.Value) &&
                        // admin title search (SQL LIKE); no-op when off
                        (term == null || s.Title.Contains(term)) &&
                        // exclude series with any completed episode (SQL NOT IN); no-op when off
                        (!applyWatched || !watchedSeriesIds.Contains(s.Id)),
                    include: q => q
                        .Include(s => s.Country)
                        .Include(s => s.SeriesCategories)
                            .ThenInclude(sc => sc.Category)
                        .Include(s => s.Seasons)
                            .ThenInclude(se => se.Episodes));

                IEnumerable<Series> sorted = sortBy?.ToLower() switch
                {
                    "imdb" => seriesList.OrderByDescending(s => s.ImdbRating ?? 0),
                    "newest" => seriesList.OrderByDescending(s => s.ReleaseDate),
                    "alphabetical" => seriesList.OrderBy(s => s.Title),
                    "popular" => await OrderByPopularityAsync(seriesList),
                    "trending" => await OrderByTrendingAsync(seriesList),
                    _ => seriesList
                };

                var allDtos = sorted.Select(MapToDto).ToList();
                return PaginationHelper.ToPaged(allDtos, page, pageSize);
            });
        }

        private async Task<IEnumerable<Series>> OrderByPopularityAsync(List<Series> seriesList)
        {
            var episodeIds = seriesList
                .SelectMany(s => s.Seasons.SelectMany(se => se.Episodes))
                .Select(e => e.Id)
                .ToList();

            var watchCounts = await _watchHistoryRepository.GetAllAsync(
                predicate: wh => wh.EpisodeId != null && episodeIds.Contains(wh.EpisodeId.Value));

            var episodeToSeriesMap = seriesList
                .SelectMany(s => s.Seasons.SelectMany(se => se.Episodes.Select(e => new { e.Id, SeriesId = s.Id })))
                .ToDictionary(x => x.Id, x => x.SeriesId);

            var countLookup = watchCounts
                .GroupBy(wh => episodeToSeriesMap.TryGetValue(wh.EpisodeId!.Value, out var seriesId) ? seriesId : Guid.Empty)
                .ToDictionary(g => g.Key, g => g.Count());

            return seriesList.OrderByDescending(s => countLookup.TryGetValue(s.Id, out var count) ? count : 0);
        }

        private async Task<IEnumerable<Series>> OrderByTrendingAsync(List<Series> seriesList)
        {
            var sevenDaysAgo = DateTime.UtcNow.AddDays(-7);

            var episodeIds = seriesList
                .SelectMany(s => s.Seasons.SelectMany(se => se.Episodes))
                .Select(e => e.Id)
                .ToList();

            var recentWatches = await _watchHistoryRepository.GetAllAsync(
                predicate: wh => wh.EpisodeId != null
                    && episodeIds.Contains(wh.EpisodeId.Value)
                    && wh.WatchedAt >= sevenDaysAgo);

            var episodeToSeriesMap = seriesList
                .SelectMany(s => s.Seasons.SelectMany(se => se.Episodes.Select(e => new { e.Id, SeriesId = s.Id })))
                .ToDictionary(x => x.Id, x => x.SeriesId);

            var countLookup = recentWatches
                .GroupBy(wh => episodeToSeriesMap.TryGetValue(wh.EpisodeId!.Value, out var seriesId) ? seriesId : Guid.Empty)
                .ToDictionary(g => g.Key, g => g.Count());

            return seriesList.OrderByDescending(s => countLookup.TryGetValue(s.Id, out var count) ? count : 0);
        }

        public async Task<GetSeriesDto?> GetByIdAsync(Guid id)
        {
            var series = await _seriesRepository.GetByIdAsync(
                id,
                include: q => q
                    .Include(s => s.Country)
                    .Include(s => s.SeriesCategories)
                        .ThenInclude(sc => sc.Category)
                    .Include(s => s.Seasons)
                        .ThenInclude(se => se.Episodes));

            return series == null ? null : MapToDto(series);
        }

        public async Task<GetSeriesDto> CreateAsync(CreateSeriesDto dto)
        {
            var series = new Series
            {
                Title = dto.Title,
                Description = dto.Description,
                ReleaseDate = dto.ReleaseDate,
                ImdbRating = dto.ImdbRating,
                PosterUrl = dto.PosterUrl,
                BackdropUrl = dto.BackdropUrl,
                TrailerUrl = dto.TrailerUrl,
                CountryId = dto.CountryId,
                SeriesCategories = dto.CategoryIds
                    .Select(categoryId => new SeriesCategory { CategoryId = categoryId })
                    .ToList()
            };

            await _seriesRepository.AddAsync(series);
            await _seriesRepository.SaveChangesAsync();
            await _cache.BumpVersionAsync(CacheEntities.Series);

            var created = await _seriesRepository.GetByIdAsync(
                series.Id,
                include: q => q
                    .Include(s => s.Country)
                    .Include(s => s.SeriesCategories)
                        .ThenInclude(sc => sc.Category)
                    .Include(s => s.Seasons));

            return MapToDto(created!);
        }

        public async Task UpdateAsync(Guid id, UpdateSeriesDto dto)
        {
            var series = await _seriesRepository.GetByIdAsync(
                id,
                include: q => q.Include(s => s.SeriesCategories),
                enableTracking: true);

            if (series is null)
                throw new KeyNotFoundException("Serial tapılmadı.");

            if (dto.Title != null) series.Title = dto.Title;
            if (dto.Description != null) series.Description = dto.Description;
            if (dto.ReleaseDate != null) series.ReleaseDate = dto.ReleaseDate.Value;
            if (dto.ImdbRating != null) series.ImdbRating = dto.ImdbRating;
            if (dto.PosterUrl != null) series.PosterUrl = dto.PosterUrl;
            if (dto.BackdropUrl != null) series.BackdropUrl = dto.BackdropUrl;
            if (dto.TrailerUrl != null) series.TrailerUrl = dto.TrailerUrl;
            if (dto.CountryId != null) series.CountryId = dto.CountryId.Value;

            if (dto.CategoryIds != null)
            {
                series.SeriesCategories.Clear();
                foreach (var categoryId in dto.CategoryIds)
                {
                    series.SeriesCategories.Add(new SeriesCategory
                    {
                        SeriesId = series.Id,
                        CategoryId = categoryId
                    });
                }
            }

            _seriesRepository.Update(series);
            await _seriesRepository.SaveChangesAsync();
            await _cache.BumpVersionAsync(CacheEntities.Series);
        }

        public async Task DeleteAsync(Guid id)
        {
            var series = await _seriesRepository.GetByIdAsync(id, enableTracking: true);
            if (series == null) throw new KeyNotFoundException("Serial tapılmadı");

            _seriesRepository.Delete(series);
            try
            {
                await _seriesRepository.SaveChangesAsync();
            }
            catch (DbUpdateException)
            {
                // Still referenced by restricted-FK rows — directly (reviews, watchlist, list items)
                // or via a watched episode (Episode -> WatchHistory is restrict, so cascading the
                // series' seasons/episodes is blocked). Surface a clean, actionable 400 instead of a
                // raw 500 (InvalidOperationException maps to 400 in GlobalExceptionMiddleware).
                throw new InvalidOperationException(
                    "This series can't be deleted because other records still reference it " +
                    "(e.g. reviews, watchlists, or watched episodes). Remove those first, then try again.");
            }
            await _cache.BumpVersionAsync(CacheEntities.Series);
        }

        public async Task<List<SimilarSeriesDto>> GetSimilarAsync(Guid seriesId)
        {
            var series = await _seriesRepository.GetByIdAsync(
                seriesId,
                include: q => q.Include(s => s.SeriesCategories));

            if (series == null)
                throw new KeyNotFoundException("Serial tapılmadı.");

            var categoryIds = series.SeriesCategories.Select(sc => sc.CategoryId).ToList();

            if (!categoryIds.Any())
                return new List<SimilarSeriesDto>();

            var candidates = await _seriesRepository.GetAllAsync(
                predicate: s => s.Id != seriesId && s.SeriesCategories.Any(sc => categoryIds.Contains(sc.CategoryId)),
                include: q => q.Include(s => s.SeriesCategories));

            var result = candidates
                .Select(s => new
                {
                    Series = s,
                    MatchCount = s.SeriesCategories.Count(sc => categoryIds.Contains(sc.CategoryId))
                })
                .OrderByDescending(x => x.MatchCount)
                .ThenByDescending(x => x.Series.ImdbRating ?? 0)
                .ThenByDescending(x => x.Series.ReelRating)
                .ThenBy(x => x.Series.Id)
                .Take(10)
                .Select(x => new SimilarSeriesDto(
                    x.Series.Id, x.Series.Title, x.Series.PosterUrl, x.Series.ImdbRating, x.Series.ReelRating))
                .ToList();

            return result;
        }

        private static GetSeriesDto MapToDto(Series series)
        {
            return new GetSeriesDto(
                series.Id,
                series.Title,
                series.Description,
                series.ReleaseDate,
                series.ImdbRating,
                series.PosterUrl,
                series.BackdropUrl,
                series.TrailerUrl,
                series.Country?.Name ?? string.Empty,
                series.SeriesCategories.Select(sc => sc.Category.Name),
                series.Seasons.Count,
                series.Seasons.Sum(s => s.Episodes.Count),
                series.ReelRating,
                series.ReelRatingCount,
                series.CountryId,
                series.SeriesCategories.Select(sc => sc.CategoryId).ToList()
            );
        }
    }
}
