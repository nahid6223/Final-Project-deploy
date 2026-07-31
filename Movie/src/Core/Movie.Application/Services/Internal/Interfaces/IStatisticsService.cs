using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.Statistics;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IStatisticsService
    {
        Task<WrappedStatsDto> GetWrappedStatsAsync(Guid userId, string scope, int? year);

        /// <summary>Series the user has partially watched (≥1 episode completed, not all). No pagination.</summary>
        Task<List<InProgressSeriesDto>> GetInProgressSeriesAsync(Guid userId);

        /// <summary>Fully-completed films + series within the scope/year window, optionally filtered by
        /// contentType ("Film"|"Series") and the user's own rating (ratingFilter 1–10), sorted
        /// (title|imdb|userRating|recent), paginated (default page size 20).</summary>
        Task<PagedResultDto<CompletedItemDto>> GetCompletedAsync(
            Guid userId, string scope, int? year, int page, int pageSize, string? contentType, string? sortBy, int? ratingFilter);
    }
}
