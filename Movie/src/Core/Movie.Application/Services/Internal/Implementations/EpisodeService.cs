using Movie.Application.Dtos.Episode;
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
    public class EpisodeService : IEpisodeService
    {
        private readonly IEpisodeRepository _episodeRepository;

        public EpisodeService(IEpisodeRepository episodeRepository)
        {
            _episodeRepository = episodeRepository;
        }

        public async Task<List<GetEpisodeDto>> GetBySeasonIdAsync(Guid seasonId)
        {
            var episodes = await _episodeRepository.GetAllAsync(
                predicate: e => e.SeasonId == seasonId);

            return episodes.Select(MapToDto).ToList();
        }

        public async Task<GetEpisodeDto?> GetByIdAsync(Guid id)
        {
            var episode = await _episodeRepository.GetByIdAsync(id);
            return episode == null ? null : MapToDto(episode);
        }

        public async Task<GetEpisodeDto> CreateAsync(CreateEpisodeDto dto)
        {
            var episode = new Episode
            {
                EpisodeNumber = dto.EpisodeNumber,
                Title = dto.Title,
                DurationMinutes = dto.DurationMinutes,
                VideoUrl = dto.VideoUrl,
                SeasonId = dto.SeasonId
            };

            await _episodeRepository.AddAsync(episode);
            await _episodeRepository.SaveChangesAsync();

            return MapToDto(episode);
        }

        public async Task UpdateAsync(Guid id, UpdateEpisodeDto dto)
        {
            var episode = await _episodeRepository.GetByIdAsync(id, enableTracking: true);

            if (episode is null)
                throw new KeyNotFoundException("Epizod tapılmadı.");

            if (dto.EpisodeNumber != null) episode.EpisodeNumber = dto.EpisodeNumber.Value;
            if (dto.Title != null) episode.Title = dto.Title;
            if (dto.DurationMinutes != null) episode.DurationMinutes = dto.DurationMinutes.Value;
            if (dto.VideoUrl != null) episode.VideoUrl = dto.VideoUrl;

            _episodeRepository.Update(episode);
            await _episodeRepository.SaveChangesAsync();
        }

        public async Task DeleteAsync(Guid id)
        {
            var episode = await _episodeRepository.GetByIdAsync(id, enableTracking: true);
            if (episode == null) throw new KeyNotFoundException("Bölüm tapılmadı");

            _episodeRepository.Delete(episode);
            await _episodeRepository.SaveChangesAsync();
        }

        private static GetEpisodeDto MapToDto(Episode episode)
        {
            return new GetEpisodeDto(
                episode.Id,
                episode.EpisodeNumber,
                episode.Title,
                episode.DurationMinutes,
                episode.VideoUrl,
                episode.SeasonId
            );
        }
    }
}
