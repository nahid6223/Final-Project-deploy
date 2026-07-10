using Movie.Application.Dtos.Season;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface ISeasonService
    {
        Task<List<GetSeasonDto>> GetBySeriesIdAsync(Guid seriesId);
        Task<GetSeasonDto?> GetByIdAsync(Guid id);
        Task<GetSeasonDto> CreateAsync(CreateSeasonDto dto);
        Task DeleteAsync(Guid id);
    }
}
