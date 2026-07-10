using Microsoft.EntityFrameworkCore;
using Movie.Application.Dtos.Season;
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
    public class SeasonService : ISeasonService
    {
        private readonly ISeasonRepository _seasonRepository;

        public SeasonService(ISeasonRepository seasonRepository)
        {
            _seasonRepository = seasonRepository;
        }

        public async Task<List<GetSeasonDto>> GetBySeriesIdAsync(Guid seriesId)
        {
            var seasons = await _seasonRepository.GetAllAsync(
                predicate: s => s.SeriesId == seriesId,
                include: q => q.Include(s => s.Episodes));

            return seasons.Select(MapToDto).ToList();
        }

        public async Task<GetSeasonDto?> GetByIdAsync(Guid id)
        {
            var season = await _seasonRepository.GetByIdAsync(
                id, include: q => q.Include(s => s.Episodes));

            return season == null ? null : MapToDto(season);
        }

        public async Task<GetSeasonDto> CreateAsync(CreateSeasonDto dto)
        {
            var season = new Season
            {
                SeasonNumber = dto.SeasonNumber,
                SeriesId = dto.SeriesId
            };

            await _seasonRepository.AddAsync(season);
            await _seasonRepository.SaveChangesAsync();

            return MapToDto(season);
        }

        public async Task DeleteAsync(Guid id)
        {
            var season = await _seasonRepository.GetByIdAsync(id, enableTracking: true);
            if (season == null) throw new KeyNotFoundException("Mövsüm tapılmadı");

            _seasonRepository.Delete(season);
            await _seasonRepository.SaveChangesAsync();
        }

        private static GetSeasonDto MapToDto(Season season)
        {
            return new GetSeasonDto(
                season.Id,
                season.SeasonNumber,
                season.SeriesId,
                season.Episodes?.Count ?? 0
            );
        }
    }
}
