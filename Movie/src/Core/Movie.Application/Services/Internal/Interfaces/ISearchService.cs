using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.Search;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface ISearchService
    {
        // Per-category paginated search — each category is queried independently
        // with its own page count.
        Task<PagedResultDto<FilmSearchItemDto>> SearchFilmsAsync(string query, int page, int pageSize);
        Task<PagedResultDto<SeriesSearchItemDto>> SearchSeriesAsync(string query, int page, int pageSize);
        Task<PagedResultDto<ActorSearchItemDto>> SearchActorsAsync(string query, int page, int pageSize);
        Task<PagedResultDto<UserSearchItemDto>> SearchUsersAsync(string query, int page, int pageSize);
        Task<PagedResultDto<GroupSearchItemDto>> SearchGroupsAsync(string query, int page, int pageSize);

        // Lightweight combined result (a few items per category) for the navbar dropdown.
        Task<SearchResultDto> QuickSearchAsync(string query, int perCategory = 4);
    }
}
