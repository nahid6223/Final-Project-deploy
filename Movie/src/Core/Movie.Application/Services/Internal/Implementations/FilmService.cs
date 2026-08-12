using Microsoft.EntityFrameworkCore;
using Movie.Application.Common;
using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.Film;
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
    public class FilmService : IFilmService
    {
        private readonly IFilmRepository _filmRepository;
        private readonly IWatchHistoryRepository _watchHistoryRepository;
        private readonly ICacheService _cache;


        public FilmService(IFilmRepository filmRepository, IWatchHistoryRepository watchHistoryRepository, ICacheService cache)
        {
            _filmRepository = filmRepository;
            _watchHistoryRepository = watchHistoryRepository;
            _cache = cache;
        }

        public async Task<PagedResultDto<GetFilmDto>> GetAllAsync(Guid? categoryId = null, string? sortBy = null, Guid? countryId = null, double? minRating = null, int page = 1, int pageSize = 25, Guid? userId = null, bool hideWatched = false, string? search = null)
        {
            // "Unwatched only" is a per-user Discover filter — it only kicks in for a signed-in user.
            var applyWatched = hideWatched && userId.HasValue;

            // Normalise the admin title search (null/blank = no filter) so it's used consistently
            // by both the cache key and the query predicate.
            var term = string.IsNullOrWhiteSpace(search) ? null : search.Trim();

            // An unfiltered listing (only a sort) is what the Home page shelves request, so it gets
            // the longer 10-min TTL; a filtered Discover browse changes more often, so it gets 5 min.
            var isShelf = !categoryId.HasValue && !countryId.HasValue && !minRating.HasValue && !applyWatched && term is null;
            var ttl = isShelf ? TimeSpan.FromMinutes(10) : TimeSpan.FromMinutes(5);

            // The watched filter is user-specific, so its cache key must carry the userId (otherwise one
            // user's "unwatched" list would be served to another). When the filter is off the key is
            // unchanged, so the default listing stays a single cross-user cache entry.
            var cacheKey = $"cat={categoryId}|sort={sortBy?.ToLower()}|country={countryId}|min={minRating}|p={page}|s={pageSize}|hw={(applyWatched ? userId : null)}|q={term?.ToLower()}";

            return await _cache.GetOrSetAsync(CacheEntities.Films, cacheKey, ttl, async () =>
            {
                // Distinct set of the user's completed film ids (small; ids only, not full history rows).
                var watchedFilmIds = applyWatched
                    ? await _watchHistoryRepository
                        .GetAll(w => w.UserId == userId!.Value && w.IsCompleted && w.FilmId != null)
                        .Select(w => w.FilmId!.Value)
                        .Distinct()
                        .ToListAsync()
                    : new List<Guid>();

                var films = await _filmRepository.GetAllAsync(
                    // filters compose with AND logic; each is skipped when its argument is null
                    predicate: f =>
                        (!categoryId.HasValue || f.FilmCategories.Any(fc => fc.CategoryId == categoryId.Value)) &&
                        (!countryId.HasValue || f.CountryId == countryId.Value) &&
                        (!minRating.HasValue || (f.ImdbRating ?? 0) >= minRating.Value) &&
                        // admin title search (SQL LIKE); no-op when off
                        (term == null || f.Title.Contains(term)) &&
                        // exclude films the user has already completed (SQL NOT IN); no-op when off
                        (!applyWatched || !watchedFilmIds.Contains(f.Id)),
                    include: q => q
                        .Include(f => f.Country)
                        .Include(f => f.FilmCategories)
                            .ThenInclude(fc => fc.Category));

                IEnumerable<Film> sorted = sortBy?.ToLower() switch
                {
                    "imdb" => films.OrderByDescending(f => f.ImdbRating ?? 0),
                    "newest" => films.OrderByDescending(f => f.ReleaseDate),
                    "alphabetical" => films.OrderBy(f => f.Title),
                    "popular" => await OrderByPopularityAsync(films),
                    "trending" => await OrderByTrendingAsync(films),
                    _ => films
                };

                var allDtos = sorted.Select(MapToDto).ToList();
                return PaginationHelper.ToPaged(allDtos, page, pageSize);
            });
        }

        private async Task<IEnumerable<Film>> OrderByPopularityAsync(List<Film> films)
        {
            var filmIds = films.Select(f => f.Id).ToList();

            var watchCounts = await _watchHistoryRepository.GetAllAsync(
                predicate: wh => wh.FilmId != null && filmIds.Contains(wh.FilmId.Value));

            var countLookup = watchCounts
                .GroupBy(wh => wh.FilmId!.Value)
                .ToDictionary(g => g.Key, g => g.Count());

            return films.OrderByDescending(f => countLookup.TryGetValue(f.Id, out var count) ? count : 0);
        }

        private async Task<IEnumerable<Film>> OrderByTrendingAsync(List<Film> films)
        {
            var filmIds = films.Select(f => f.Id).ToList();
            var sevenDaysAgo = DateTime.UtcNow.AddDays(-7);

            var recentWatches = await _watchHistoryRepository.GetAllAsync(
                predicate: wh => wh.FilmId != null
                    && filmIds.Contains(wh.FilmId.Value)
                    && wh.WatchedAt >= sevenDaysAgo);

            var countLookup = recentWatches
                .GroupBy(wh => wh.FilmId!.Value)
                .ToDictionary(g => g.Key, g => g.Count());

            return films.OrderByDescending(f => countLookup.TryGetValue(f.Id, out var count) ? count : 0);
        }

        public async Task<GetFilmDto?> GetByIdAsync(Guid id)
        {
            var film = await _filmRepository.GetByIdAsync(
                id,
                include: q => q
                    .Include(f => f.Country)
                    .Include(f => f.FilmCategories)
                        .ThenInclude(fc => fc.Category));

            return film == null ? null : MapToDto(film);
        }

        public async Task<GetFilmDto> CreateAsync(CreateFilmDto dto)
        {
            var film = new Film
            {
                Title = dto.Title,
                Description = dto.Description,
                ReleaseDate = dto.ReleaseDate,
                DurationMinutes = dto.DurationMinutes,
                ImdbRating = dto.ImdbRating,
                PosterUrl = dto.PosterUrl,
                TrailerUrl = dto.TrailerUrl,
                VideoUrl = dto.VideoUrl,
                LogoUrl = dto.LogoUrl,
                BackdropUrl = dto.BackdropUrl,
                CountryId = dto.CountryId,
                FilmCategories = dto.CategoryIds
                    .Select(categoryId => new FilmCategory { CategoryId = categoryId })
                    .ToList()
            };

            await _filmRepository.AddAsync(film);
            await _filmRepository.SaveChangesAsync();
            await _cache.BumpVersionAsync(CacheEntities.Films);

            var created = await _filmRepository.GetByIdAsync(
                film.Id,
                include: q => q
                    .Include(f => f.Country)
                    .Include(f => f.FilmCategories)
                        .ThenInclude(fc => fc.Category));

            return MapToDto(created!);
        }


        public async Task UpdateAsync(Guid id, UpdateFilmDto dto)
        {
            var film = await _filmRepository.GetByIdAsync(
                id,
                include: q => q.Include(f => f.FilmCategories),
                enableTracking: true);

            if (film == null) throw new KeyNotFoundException("Film tapılmadı");

            if (dto.Title != null) film.Title = dto.Title;
            if (dto.Description != null) film.Description = dto.Description;
            if (dto.ReleaseDate.HasValue) film.ReleaseDate = dto.ReleaseDate.Value;
            if (dto.DurationMinutes.HasValue) film.DurationMinutes = dto.DurationMinutes.Value;
            if (dto.ImdbRating.HasValue) film.ImdbRating = dto.ImdbRating;
            if (dto.PosterUrl != null) film.PosterUrl = dto.PosterUrl;
            if (dto.TrailerUrl != null) film.TrailerUrl = dto.TrailerUrl;
            if (dto.VideoUrl != null) film.VideoUrl = dto.VideoUrl;
            if (dto.LogoUrl != null) film.LogoUrl = dto.LogoUrl;
            if (dto.BackdropUrl != null) film.BackdropUrl = dto.BackdropUrl;
            if (dto.CountryId.HasValue) film.CountryId = dto.CountryId.Value;

            if (dto.CategoryIds != null)
            {
                film.FilmCategories.Clear();
                foreach (var categoryId in dto.CategoryIds)
                    film.FilmCategories.Add(new FilmCategory { CategoryId = categoryId });
            }

            _filmRepository.Update(film);
            await _filmRepository.SaveChangesAsync();
            await _cache.BumpVersionAsync(CacheEntities.Films);
        }

        public async Task DeleteAsync(Guid id)
        {
            var film = await _filmRepository.GetByIdAsync(id, enableTracking: true);
            if (film == null) throw new KeyNotFoundException("Film tapılmadı");

            _filmRepository.Delete(film);
            try
            {
                await _filmRepository.SaveChangesAsync();
            }
            catch (DbUpdateException)
            {
                // The film is still referenced by rows that use a restricted FK (e.g. reviews,
                // duels, weekly votes/results). Surface a clean, actionable message instead of a
                // raw 500 — InvalidOperationException maps to 400 in GlobalExceptionMiddleware.
                throw new InvalidOperationException(
                    "This film can't be deleted because other records still reference it " +
                    "(e.g. reviews, duels, or weekly votes). Remove those first, then try again.");
            }
            await _cache.BumpVersionAsync(CacheEntities.Films);
        }

        public async Task<List<SimilarFilmDto>> GetSimilarAsync(Guid filmId)
        {
            var film = await _filmRepository.GetByIdAsync(
                filmId,
                include: q => q.Include(f => f.FilmCategories));

            if (film == null)
                throw new KeyNotFoundException("Film tapılmadı.");

            var categoryIds = film.FilmCategories.Select(fc => fc.CategoryId).ToList();

            if (!categoryIds.Any())
                return new List<SimilarFilmDto>();

            var candidates = await _filmRepository.GetAllAsync(
                predicate: f => f.Id != filmId && f.FilmCategories.Any(fc => categoryIds.Contains(fc.CategoryId)),
                include: q => q.Include(f => f.FilmCategories));

            var result = candidates
                .Select(f => new
                {
                    Film = f,
                    MatchCount = f.FilmCategories.Count(fc => categoryIds.Contains(fc.CategoryId))
                })
                .OrderByDescending(x => x.MatchCount)
                .ThenByDescending(x => x.Film.ImdbRating ?? 0)
                .ThenByDescending(x => x.Film.ReelRating)
                .ThenBy(x => x.Film.Id)
                .Take(10)
                .Select(x => new SimilarFilmDto(
                    x.Film.Id, x.Film.Title, x.Film.PosterUrl, x.Film.ImdbRating, x.Film.ReelRating))
                .ToList();

            return result;
        }

        public async Task<CollectionDto?> GetCollectionAsync(Guid filmId)
        {
            var film = await _filmRepository.GetByIdAsync(filmId);
            if (film == null)
                throw new KeyNotFoundException("Film tapılmadı.");

            // Standalone film (no TMDB collection backfilled) → no section.
            if (film.TmdbCollectionId == null)
                return null;

            // All films from the same franchise that exist in OUR catalog, in story order
            // (release date). TMDB's collection listing isn't reliably ordered, but release
            // date matches chronological/story order for essentially all live-action sagas.
            var members = await _filmRepository.GetAllAsync(
                predicate: f => f.TmdbCollectionId == film.TmdbCollectionId);

            var ordered = members.OrderBy(f => f.ReleaseDate).ToList();

            // A single catalog entry isn't a meaningful "collection" row (nothing else to
            // navigate to) — hide it. The number badges are 1-based over what we actually have.
            if (ordered.Count < 2)
                return null;

            var films = ordered
                .Select((f, i) => new CollectionFilmDto(
                    f.Id,
                    f.Title,
                    f.PosterUrl,
                    f.ReleaseDate == default ? (int?)null : f.ReleaseDate.Year,
                    i + 1))
                .ToList();

            return new CollectionDto(
                film.TmdbCollectionId.Value,
                string.IsNullOrWhiteSpace(film.CollectionName) ? "Collection" : film.CollectionName!,
                films);
        }

        private static GetFilmDto MapToDto(Film film)
        {
            return new GetFilmDto(
                film.Id,
                film.Title,
                film.Description,
                film.ReleaseDate,
                film.DurationMinutes,
                film.ImdbRating,
                film.PosterUrl,
                film.TrailerUrl,
                film.VideoUrl,
                film.LogoUrl,
                film.BackdropUrl,
                film.Country?.Name ?? string.Empty,
                film.FilmCategories.Select(fc => fc.Category.Name),
                film.ReelRating,
                film.ReelRatingCount,
                film.CountryId,
                film.FilmCategories.Select(fc => fc.CategoryId).ToList(),
                film.TmdbId
            );
        }
    }
}
