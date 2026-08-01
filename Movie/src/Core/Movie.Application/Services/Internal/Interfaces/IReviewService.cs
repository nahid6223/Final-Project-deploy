using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.Review;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{

    public interface IReviewService
    {
        Task<GetReviewDto> CreateOrUpdateAsync(Guid userId, CreateReviewDto dto);
        Task DeleteAsync(Guid reviewId, Guid userId);
        Task<GetReviewDto?> GetMineForContentAsync(Guid userId, Guid? filmId, Guid? seriesId);
        Task<PagedResultDto<GetReviewDto>> GetByFilmAsync(Guid filmId, int page = 1, int pageSize = 10);
        Task<PagedResultDto<GetReviewDto>> GetBySeriesAsync(Guid seriesId, int page = 1, int pageSize = 10);
        Task<PagedResultDto<GetReviewDto>> GetByUserAsync(Guid userId, int page = 1, int pageSize = 10);
    }
}
