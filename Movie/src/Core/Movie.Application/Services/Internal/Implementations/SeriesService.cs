using Microsoft.EntityFrameworkCore;
using Movie.Application.Dtos.Series;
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

        public SeriesService(ISeriesRepository seriesRepository)
        {
            _seriesRepository = seriesRepository;
        }

        public async Task<List<GetSeriesDto>> GetAllAsync()
        {
            var seriesList = await _seriesRepository.GetAllAsync(
                include: q => q
                    .Include(s => s.Country)
                    .Include(s => s.SeriesCategories)
                        .ThenInclude(sc => sc.Category)
                    .Include(s => s.Seasons)
                        .ThenInclude(se => se.Episodes));

            return seriesList.Select(MapToDto).ToList();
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
                TrailerUrl = dto.TrailerUrl,
                CountryId = dto.CountryId,
                SeriesCategories = dto.CategoryIds
                    .Select(categoryId => new SeriesCategory { CategoryId = categoryId })
                    .ToList()
            };

            await _seriesRepository.AddAsync(series);
            await _seriesRepository.SaveChangesAsync();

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

            if (series == null) throw new KeyNotFoundException("Serial tapılmadı");

            series.Title = dto.Title;
            series.Description = dto.Description;
            series.ReleaseDate = dto.ReleaseDate;
            series.ImdbRating = dto.ImdbRating;
            series.PosterUrl = dto.PosterUrl;
            series.TrailerUrl = dto.TrailerUrl;
            series.CountryId = dto.CountryId;

            series.SeriesCategories.Clear();
            foreach (var categoryId in dto.CategoryIds)
                series.SeriesCategories.Add(new SeriesCategory { CategoryId = categoryId });

            _seriesRepository.Update(series);
            await _seriesRepository.SaveChangesAsync();
        }

        public async Task DeleteAsync(Guid id)
        {
            var series = await _seriesRepository.GetByIdAsync(id, enableTracking: true);
            if (series == null) throw new KeyNotFoundException("Serial tapılmadı");

            _seriesRepository.Delete(series);
            await _seriesRepository.SaveChangesAsync();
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
                series.TrailerUrl,
                series.Country?.Name ?? string.Empty,
                series.SeriesCategories.Select(sc => sc.Category.Name),
                series.Seasons.Count,
                series.Seasons.Sum(s => s.Episodes.Count)
            );
        }
    }
}
