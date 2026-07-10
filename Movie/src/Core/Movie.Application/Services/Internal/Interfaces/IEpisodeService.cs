using Movie.Application.Dtos.Episode;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IEpisodeService
    {
        Task<List<GetEpisodeDto>> GetBySeasonIdAsync(Guid seasonId);
        Task<GetEpisodeDto?> GetByIdAsync(Guid id);
        Task<GetEpisodeDto> CreateAsync(CreateEpisodeDto dto);
        Task UpdateAsync(Guid id, UpdateEpisodeDto dto);
        Task DeleteAsync(Guid id);
    }
}
