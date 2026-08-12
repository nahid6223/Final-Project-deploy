using Microsoft.EntityFrameworkCore;
using Movie.Application.Common;
using Movie.Application.Dtos.Actor;
using Movie.Application.Dtos.Common;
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
    public class ActorService : IActorService
    {
        private readonly IActorRepository _actorRepository;
        private readonly IFilmCastRepository _filmCastRepository;
        private readonly ISeriesCastRepository _seriesCastRepository;
        private readonly ICacheService _cache;

        public ActorService(
            IActorRepository actorRepository,
            IFilmCastRepository filmCastRepository,
            ISeriesCastRepository seriesCastRepository,
            ICacheService cache)
        {
            _actorRepository = actorRepository;
            _filmCastRepository = filmCastRepository;
            _seriesCastRepository = seriesCastRepository;
            _cache = cache;
        }

        public async Task<PagedResultDto<ActorListItemDto>> GetAllAsync(
            Gender? gender = null,
            bool? hasWonOscar = null,
            bool? isAlive = null,
            string? sortBy = null,
            string? search = null,
            int page = 1,
            int pageSize = 20)
        {
            var cacheKey = $"gender={gender}|oscar={hasWonOscar}|alive={isAlive}|sort={sortBy?.ToLower()}|q={search?.Trim().ToLower()}|p={page}|s={pageSize}";

            return await _cache.GetOrSetAsync(CacheEntities.Actors, cacheKey, TimeSpan.FromMinutes(5), () =>
                GetAllUncachedAsync(gender, hasWonOscar, isAlive, sortBy, search, page, pageSize));
        }

        private async Task<PagedResultDto<ActorListItemDto>> GetAllUncachedAsync(
            Gender? gender,
            bool? hasWonOscar,
            bool? isAlive,
            string? sortBy,
            string? search,
            int page,
            int pageSize)
        {
            var actors = await _actorRepository.GetAllAsync();

            IEnumerable<Actor> filtered = actors;

            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim();
                filtered = filtered.Where(a =>
                    a.FullName != null &&
                    a.FullName.Contains(term, StringComparison.OrdinalIgnoreCase));
            }

            if (gender.HasValue)
                filtered = filtered.Where(a => a.Gender == gender.Value);

            if (hasWonOscar.HasValue)
                filtered = filtered.Where(a => a.HasWonOscar == hasWonOscar.Value);

            if (isAlive.HasValue)
                filtered = isAlive.Value
                    ? filtered.Where(a => a.DateOfDeath == null)
                    : filtered.Where(a => a.DateOfDeath != null);

            var filteredList = filtered.ToList();

            List<Actor> sorted;

            if (sortBy?.ToLower() == "popular")
            {
                var actorIds = filteredList.Select(a => a.Id).ToList();

                var filmCasts = await _filmCastRepository.GetAllAsync(
                    predicate: fc => actorIds.Contains(fc.ActorId),
                    include: q => q.Include(fc => fc.Film));

                var seriesCasts = await _seriesCastRepository.GetAllAsync(
                    predicate: sc => actorIds.Contains(sc.ActorId),
                    include: q => q.Include(sc => sc.Series));

                var ratingsByActor = new Dictionary<Guid, List<double>>();

                foreach (var fc in filmCasts.Where(fc => fc.Film?.ImdbRating != null))
                {
                    if (!ratingsByActor.ContainsKey(fc.ActorId))
                        ratingsByActor[fc.ActorId] = new List<double>();
                    ratingsByActor[fc.ActorId].Add(fc.Film!.ImdbRating!.Value);
                }

                foreach (var sc in seriesCasts.Where(sc => sc.Series?.ImdbRating != null))
                {
                    if (!ratingsByActor.ContainsKey(sc.ActorId))
                        ratingsByActor[sc.ActorId] = new List<double>();
                    ratingsByActor[sc.ActorId].Add(sc.Series!.ImdbRating!.Value);
                }

                sorted = filteredList
                    .OrderByDescending(a => ratingsByActor.TryGetValue(a.Id, out var ratings) && ratings.Any()
                        ? ratings.Average()
                        : 0)
                    .ToList();
            }
            else if (sortBy?.ToLower() == "youngest")
            {
                // youngest first = most recent DateOfBirth; actors without a DOB sort last
                sorted = filteredList
                    .OrderBy(a => a.DateOfBirth == null)
                    .ThenByDescending(a => a.DateOfBirth)
                    .ToList();
            }
            else if (sortBy?.ToLower() == "oldest")
            {
                // oldest first = earliest DateOfBirth; actors without a DOB sort last
                sorted = filteredList
                    .OrderBy(a => a.DateOfBirth == null)
                    .ThenBy(a => a.DateOfBirth)
                    .ToList();
            }
            else
            {
                sorted = filteredList.OrderBy(a => a.FullName).ToList();
            }

            var allDtos = sorted
                .Select(a => new ActorListItemDto(
                    a.Id, a.FullName, a.PhotoUrl, a.HasWonOscar,
                    a.DateOfBirth, a.DateOfDeath, a.CountryName, a.Gender))
                .ToList();

            return PaginationHelper.ToPaged(allDtos, page, pageSize);
        }

        public async Task<GetActorDto?> GetByIdAsync(Guid id)
        {
            var actor = await _actorRepository.GetByIdAsync(id);
            if (actor == null) return null;

            var filmCasts = await _filmCastRepository.GetAllAsync(
                predicate: fc => fc.ActorId == id,
                include: q => q.Include(fc => fc.Film));

            var seriesCasts = await _seriesCastRepository.GetAllAsync(
                predicate: sc => sc.ActorId == id,
                include: q => q.Include(sc => sc.Series));

            var filmography = new List<FilmographyItemDto>();

            filmography.AddRange(filmCasts
                .Where(fc => fc.Film != null)
                .Select(fc => new FilmographyItemDto(
                    fc.Film.Id,
                    fc.Film.Title,
                    "Film",
                    fc.Film.PosterUrl,
                    fc.CharacterName,
                    fc.Film.ReleaseDate,
                    fc.Film.ImdbRating
                )));

            filmography.AddRange(seriesCasts
                .Where(sc => sc.Series != null)
                .Select(sc => new FilmographyItemDto(
                    sc.Series.Id,
                    sc.Series.Title,
                    "Series",
                    sc.Series.PosterUrl,
                    sc.CharacterName,
                    sc.Series.ReleaseDate,
                    sc.Series.ImdbRating
                )));

            return MapToDto(actor, filmography.OrderByDescending(f => f.ReleaseDate).ToList());
        }

        public async Task<GetActorDto> CreateAsync(CreateActorDto dto)
        {
            var actor = new Actor
            {
                FullName = dto.FullName,
                PhotoUrl = dto.PhotoUrl,
                Bio = dto.Bio,
                DateOfBirth = dto.DateOfBirth,
                DateOfDeath = dto.DateOfDeath,
                CountryName = dto.CountryName,
                Gender = dto.Gender,
                HasWonOscar = dto.HasWonOscar
            };

            await _actorRepository.AddAsync(actor);
            await _actorRepository.SaveChangesAsync();
            await _cache.BumpVersionAsync(CacheEntities.Actors);

            return MapToDto(actor, new List<FilmographyItemDto>());
        }

        public async Task UpdateAsync(Guid id, UpdateActorDto dto)
        {
            var actor = await _actorRepository.GetByIdAsync(id, enableTracking: true);
            if (actor == null)
                throw new KeyNotFoundException("Aktyor tapılmadı.");

            if (dto.FullName != null) actor.FullName = dto.FullName;
            if (dto.PhotoUrl != null) actor.PhotoUrl = dto.PhotoUrl;
            if (dto.Bio != null) actor.Bio = dto.Bio;
            if (dto.DateOfBirth != null) actor.DateOfBirth = dto.DateOfBirth;
            if (dto.DateOfDeath != null) actor.DateOfDeath = dto.DateOfDeath;
            if (dto.CountryName != null) actor.CountryName = dto.CountryName;
            if (dto.Gender != null) actor.Gender = dto.Gender;
            if (dto.HasWonOscar != null) actor.HasWonOscar = dto.HasWonOscar.Value;

            _actorRepository.Update(actor);
            await _actorRepository.SaveChangesAsync();
            await _cache.BumpVersionAsync(CacheEntities.Actors);
        }

        public async Task DeleteAsync(Guid id)
        {
            var actor = await _actorRepository.GetByIdAsync(id, enableTracking: true);
            if (actor == null)
                throw new KeyNotFoundException("Aktyor tapılmadı.");

            _actorRepository.Delete(actor);
            try
            {
                await _actorRepository.SaveChangesAsync();
            }
            catch (DbUpdateException)
            {
                // The actor is still referenced by film/series cast rows via a restricted FK.
                // Surface a clean, actionable message instead of a raw 500 —
                // InvalidOperationException maps to 400 in GlobalExceptionMiddleware.
                throw new InvalidOperationException(
                    "This actor can't be deleted because they're still linked to one or more " +
                    "films or series. Remove them from those casts first, then try again.");
            }
            await _cache.BumpVersionAsync(CacheEntities.Actors);
        }

        // ---- Film Cast ----

        public async Task AddCastToFilmAsync(Guid filmId, AddCastDto dto)
        {
            var exists = await _filmCastRepository.AnyAsync(fc => fc.FilmId == filmId && fc.ActorId == dto.ActorId);
            if (exists)
                throw new InvalidOperationException("Bu aktyor artıq bu filmə əlavə olunub.");

            var filmCast = new FilmCast
            {
                FilmId = filmId,
                ActorId = dto.ActorId,
                CharacterName = dto.CharacterName,
                Order = dto.Order
            };

            await _filmCastRepository.AddAsync(filmCast);
            await _filmCastRepository.SaveChangesAsync();
        }

        public async Task RemoveCastFromFilmAsync(Guid filmId, Guid actorId)
        {
            var filmCast = await _filmCastRepository.GetAsync(
                fc => fc.FilmId == filmId && fc.ActorId == actorId, enableTracking: true);

            if (filmCast == null)
                throw new KeyNotFoundException("Bu aktyor bu filmdə tapılmadı.");

            _filmCastRepository.Delete(filmCast);
            await _filmCastRepository.SaveChangesAsync();
        }

        public async Task<List<CastMemberDto>> GetFilmCastAsync(Guid filmId)
        {
            var cast = await _filmCastRepository.GetAllAsync(
                predicate: fc => fc.FilmId == filmId,
                include: q => q.Include(fc => fc.Actor));

            return cast
                .OrderBy(fc => fc.Order)
                .Select(fc => new CastMemberDto(fc.ActorId, fc.Actor.FullName, fc.Actor.PhotoUrl, fc.CharacterName, fc.Order))
                .ToList();
        }

        // ---- Series Cast ----

        public async Task AddCastToSeriesAsync(Guid seriesId, AddCastDto dto)
        {
            var exists = await _seriesCastRepository.AnyAsync(sc => sc.SeriesId == seriesId && sc.ActorId == dto.ActorId);
            if (exists)
                throw new InvalidOperationException("Bu aktyor artıq bu seriala əlavə olunub.");

            var seriesCast = new SeriesCast
            {
                SeriesId = seriesId,
                ActorId = dto.ActorId,
                CharacterName = dto.CharacterName,
                Order = dto.Order
            };

            await _seriesCastRepository.AddAsync(seriesCast);
            await _seriesCastRepository.SaveChangesAsync();
        }

        public async Task RemoveCastFromSeriesAsync(Guid seriesId, Guid actorId)
        {
            var seriesCast = await _seriesCastRepository.GetAsync(
                sc => sc.SeriesId == seriesId && sc.ActorId == actorId, enableTracking: true);

            if (seriesCast == null)
                throw new KeyNotFoundException("Bu aktyor bu serialda tapılmadı.");

            _seriesCastRepository.Delete(seriesCast);
            await _seriesCastRepository.SaveChangesAsync();
        }

        public async Task<List<CastMemberDto>> GetSeriesCastAsync(Guid seriesId)
        {
            var cast = await _seriesCastRepository.GetAllAsync(
                predicate: sc => sc.SeriesId == seriesId,
                include: q => q.Include(sc => sc.Actor));

            return cast
                .OrderBy(sc => sc.Order)
                .Select(sc => new CastMemberDto(sc.ActorId, sc.Actor.FullName, sc.Actor.PhotoUrl, sc.CharacterName, sc.Order))
                .ToList();
        }

        private static GetActorDto MapToDto(Actor actor, List<FilmographyItemDto> filmography) =>
            new(
                actor.Id,
                actor.FullName,
                actor.PhotoUrl,
                actor.Bio,
                actor.DateOfBirth,
                actor.DateOfDeath,
                actor.CountryName,
                actor.Gender,
                actor.HasWonOscar,
                filmography
            );
    }
}