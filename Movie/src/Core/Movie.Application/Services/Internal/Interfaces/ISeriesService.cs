using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.Series;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface ISeriesService
    {
        Task<PagedResultDto<GetSeriesDto>> GetAllAsync(Guid? categoryId = null, string? sortBy = null, Guid? countryId = null, double? minRating = null, int page = 1, int pageSize = 25, Guid? userId = null, bool hideWatched = false, string? search = null);
        Task<GetSeriesDto?> GetByIdAsync(Guid id);
        Task<GetSeriesDto> CreateAsync(CreateSeriesDto dto);
        Task UpdateAsync(Guid id, UpdateSeriesDto dto);
        Task DeleteAsync(Guid id);
        Task<List<SimilarSeriesDto>> GetSimilarAsync(Guid seriesId);
    }
}
