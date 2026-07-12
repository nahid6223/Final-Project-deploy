using Microsoft.EntityFrameworkCore;
using Movie.Application.Dtos.Film;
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

        public FilmService(IFilmRepository filmRepository)
        {
            _filmRepository = filmRepository;
        }

        public async Task<List<GetFilmDto>> GetAllAsync()
        {
            var films = await _filmRepository.GetAllAsync(
                include: q => q
                    .Include(f => f.Country)
                    .Include(f => f.FilmCategories)
                        .ThenInclude(fc => fc.Category));

            return films.Select(MapToDto).ToList();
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
                CountryId = dto.CountryId,
                FilmCategories = dto.CategoryIds
                    .Select(categoryId => new FilmCategory { CategoryId = categoryId })
                    .ToList()
            };

            await _filmRepository.AddAsync(film);
            await _filmRepository.SaveChangesAsync();

            var created = await _filmRepository.GetByIdAsync(
                film.Id,
                include: q => q
                    .Include(f => f.Country)
                    .Include(f => f.FilmCategories)
                        .ThenInclude(fc => fc.Category));

            return MapToDto(created!);
        }

        //public async Task UpdateAsync(Guid id, UpdateFilmDto dto)
        //{
        //    var film = await _filmRepository.GetByIdAsync(
        //        id,
        //        include: q => q.Include(f => f.FilmCategories),
        //        enableTracking: true);

        //    if (film == null) throw new KeyNotFoundException("Film tapılmadı");

        //    film.Title = dto.Title;
        //    film.Description = dto.Description;
        //    film.ReleaseDate = dto.ReleaseDate;
        //    film.DurationMinutes = dto.DurationMinutes;
        //    film.ImdbRating = dto.ImdbRating;
        //    film.PosterUrl = dto.PosterUrl;
        //    film.TrailerUrl = dto.TrailerUrl;
        //    film.CountryId = dto.CountryId;

        //    film.FilmCategories.Clear();
        //    foreach (var categoryId in dto.CategoryIds)
        //        film.FilmCategories.Add(new FilmCategory { CategoryId = categoryId });

        //    _filmRepository.Update(film);
        //    await _filmRepository.SaveChangesAsync();
        //}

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
            if (dto.CountryId.HasValue) film.CountryId = dto.CountryId.Value;

            if (dto.CategoryIds != null)
            {
                film.FilmCategories.Clear();
                foreach (var categoryId in dto.CategoryIds)
                    film.FilmCategories.Add(new FilmCategory { CategoryId = categoryId });
            }

            _filmRepository.Update(film);
            await _filmRepository.SaveChangesAsync();
        }

        public async Task DeleteAsync(Guid id)
        {
            var film = await _filmRepository.GetByIdAsync(id, enableTracking: true);
            if (film == null) throw new KeyNotFoundException("Film tapılmadı");

            _filmRepository.Delete(film);
            await _filmRepository.SaveChangesAsync();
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
                film.Country?.Name ?? string.Empty,
                film.FilmCategories.Select(fc => fc.Category.Name)
            );
        }
    }
}
