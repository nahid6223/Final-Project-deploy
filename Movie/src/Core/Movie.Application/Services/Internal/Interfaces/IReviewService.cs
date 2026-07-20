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
        Task<List<GetReviewDto>> GetByFilmAsync(Guid filmId);
        Task<List<GetReviewDto>> GetBySeriesAsync(Guid seriesId);
        Task<List<GetReviewDto>> GetByUserAsync(Guid userId);
    }
}
