using Movie.Application.Dtos.Country;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface ICountryService
    {
        Task<List<GetCountryDto>> GetAllAsync();
        Task<GetCountryDto?> GetByIdAsync(Guid id);
        Task<GetCountryDto> CreateAsync(CreateCountryDto dto);
        Task UpdateAsync(Guid id, UpdateCountryDto dto);
        Task DeleteAsync(Guid id);
        Task<List<GetCountryWithUnlockStatusDto>> GetAllWithUnlockStatusAsync(Guid userId);
        Task<MapStatsDto> GetMapStatsAsync(Guid userId);
    }
}
