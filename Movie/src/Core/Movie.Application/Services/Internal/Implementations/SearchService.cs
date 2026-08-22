using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Movie.Application.Common;
using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.Search;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class SearchService : ISearchService
    {
        private readonly IFilmRepository _filmRepository;
        private readonly ISeriesRepository _seriesRepository;
        private readonly UserManager<AppUser> _userManager;
        private readonly IGroupRepository _groupRepository;
        private readonly IActorRepository _actorRepository;

        public SearchService(
            IFilmRepository filmRepository,
            ISeriesRepository seriesRepository,
            UserManager<AppUser> userManager,
            IGroupRepository groupRepository,
            IActorRepository actorRepository)
        {
            _filmRepository = filmRepository;
            _seriesRepository = seriesRepository;
            _userManager = userManager;
            _groupRepository = groupRepository;
            _actorRepository = actorRepository;
        }

        // Materialise a single page from an already-ordered/projected query. COUNT + OFFSET/FETCH both
        // run in SQL — nothing is pulled into memory except the page itself. Mirrors PaginationHelper's
        // page/size clamping and result shape so callers stay consistent.
        private static async Task<PagedResultDto<TDto>> ToSqlPagedAsync<TDto>(IQueryable<TDto> ordered, int page, int pageSize)
        {
            if (page < 1) page = 1;
            if (pageSize < 1) pageSize = 20;

            var totalCount = await ordered.CountAsync();
            var items = await ordered
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var totalPages = (int)Math.Ceiling(totalCount / (double)pageSize);
            return new PagedResultDto<TDto>(items, totalCount, page, pageSize, totalPages);
        }

        public async Task<PagedResultDto<FilmSearchItemDto>> SearchFilmsAsync(string query, int page, int pageSize)
        {
            if (string.IsNullOrWhiteSpace(query))
                return PaginationHelper.ToPaged(new List<FilmSearchItemDto>(), page, pageSize);

            // Rank "starts with" ahead of "contains" (both case-insensitive LIKE via the DB's default
            // CI collation), then alphabetical within each group. Ordering + paging run in SQL
            // (CASE WHEN + LIKE, then OFFSET/FETCH), so only the requested page is materialised.
            var matches = _filmRepository.GetAll(predicate: f => f.Title.Contains(query))
                .OrderBy(f => f.Title.StartsWith(query) ? 0 : 1)
                .ThenBy(f => f.Title)
                .Select(f => new FilmSearchItemDto(f.Id, f.Title, f.PosterUrl, f.ReleaseDate));

            return await ToSqlPagedAsync(matches, page, pageSize);
        }

        public async Task<PagedResultDto<SeriesSearchItemDto>> SearchSeriesAsync(string query, int page, int pageSize)
        {
            if (string.IsNullOrWhiteSpace(query))
                return PaginationHelper.ToPaged(new List<SeriesSearchItemDto>(), page, pageSize);

            // "Starts with" before "contains", then alphabetical; ordering + paging pushed to SQL.
            var matches = _seriesRepository.GetAll(predicate: s => s.Title.Contains(query))
                .OrderBy(s => s.Title.StartsWith(query) ? 0 : 1)
                .ThenBy(s => s.Title)
                .Select(s => new SeriesSearchItemDto(s.Id, s.Title, s.PosterUrl));

            return await ToSqlPagedAsync(matches, page, pageSize);
        }

        public async Task<PagedResultDto<ActorSearchItemDto>> SearchActorsAsync(string query, int page, int pageSize)
        {
            if (string.IsNullOrWhiteSpace(query))
                return PaginationHelper.ToPaged(new List<ActorSearchItemDto>(), page, pageSize);

            // "Starts with" before "contains", then alphabetical; ordering + paging pushed to SQL.
            var matches = _actorRepository.GetAll(predicate: a => a.FullName.Contains(query))
                .OrderBy(a => a.FullName.StartsWith(query) ? 0 : 1)
                .ThenBy(a => a.FullName)
                .Select(a => new ActorSearchItemDto(a.Id, a.FullName, a.PhotoUrl));

            return await ToSqlPagedAsync(matches, page, pageSize);
        }

        public async Task<PagedResultDto<UserSearchItemDto>> SearchUsersAsync(string query, int page, int pageSize)
        {
            if (string.IsNullOrWhiteSpace(query))
                return PaginationHelper.ToPaged(new List<UserSearchItemDto>(), page, pageSize);

            var users = _userManager.Users
                .Where(u => u.UserName != null && u.UserName.Contains(query))
                .OrderBy(u => u.UserName)
                .ToList();

            var items = users
                .Select(u => new UserSearchItemDto(u.Id, u.UserName!, u.ProfilePictureUrl))
                .ToList();

            return PaginationHelper.ToPaged(items, page, pageSize);
        }

        public async Task<PagedResultDto<GroupSearchItemDto>> SearchGroupsAsync(string query, int page, int pageSize)
        {
            if (string.IsNullOrWhiteSpace(query))
                return PaginationHelper.ToPaged(new List<GroupSearchItemDto>(), page, pageSize);

            // Only Public groups are discoverable via search; Private ones are invite-only.
            var groups = await _groupRepository.GetAllAsync(
                predicate: g => g.Name.Contains(query) && g.Visibility == Movie.Domain.Enums.GroupVisibility.Public,
                include: q => q.Include(g => g.GroupMembers));

            var items = groups
                .OrderBy(g => g.Name)
                .Select(g => new GroupSearchItemDto(g.Id, g.Name, g.AvatarUrl, g.GroupMembers.Count))
                .ToList();

            return PaginationHelper.ToPaged(items, page, pageSize);
        }

        // Combined top-N-per-category result for the live navbar dropdown.
        // Reuses the per-category methods (page 1, tiny page size) to stay DRY.
        public async Task<SearchResultDto> QuickSearchAsync(string query, int perCategory = 4)
        {
            if (string.IsNullOrWhiteSpace(query))
                return new SearchResultDto(new(), new(), new(), new(), new());

            var films = await SearchFilmsAsync(query, 1, perCategory);
            var series = await SearchSeriesAsync(query, 1, perCategory);
            var users = await SearchUsersAsync(query, 1, perCategory);
            var groups = await SearchGroupsAsync(query, 1, perCategory);
            var actors = await SearchActorsAsync(query, 1, perCategory);

            return new SearchResultDto(
                films.Items,
                series.Items,
                users.Items,
                groups.Items,
                actors.Items
            );
        }
    }
}
