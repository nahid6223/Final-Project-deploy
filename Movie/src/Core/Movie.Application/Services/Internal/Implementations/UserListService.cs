using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Movie.Application.Dtos.UserList;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Content;
using Movie.Domain.Models.Identity;

namespace Movie.Application.Services.Internal.Implementations
{
    public class UserListService : IUserListService
    {
        // Free tier can own up to this many lists; Pro/ProPlus are unlimited.
        private const int StandardListLimit = 5;

        private readonly IUserListRepository _listRepo;
        private readonly IUserListItemRepository _itemRepo;
        private readonly IFilmRepository _filmRepo;
        private readonly ISeriesRepository _seriesRepo;
        private readonly UserManager<AppUser> _userManager;
        private readonly IQuestService _questService;

        public UserListService(
            IUserListRepository listRepo,
            IUserListItemRepository itemRepo,
            IFilmRepository filmRepo,
            ISeriesRepository seriesRepo,
            UserManager<AppUser> userManager,
            IQuestService questService)
        {
            _listRepo = listRepo;
            _itemRepo = itemRepo;
            _filmRepo = filmRepo;
            _seriesRepo = seriesRepo;
            _userManager = userManager;
            _questService = questService;
        }

        public async Task<List<UserListSummaryDto>> GetMineAsync(Guid userId)
        {
            var lists = await _listRepo.GetAllAsync(
                predicate: l => l.UserId == userId,
                include: q => q
                    .Include(l => l.Items).ThenInclude(i => i.Film)
                    .Include(l => l.Items).ThenInclude(i => i.Series),
                enableTracking: false);

            return lists
                .OrderByDescending(l => l.UpdatedAt ?? l.CreatedAt)
                .Select(MapSummary)
                .ToList();
        }

        public async Task<UserListDetailDto?> GetByIdAsync(Guid listId)
        {
            var list = await _listRepo.GetByIdAsync(
                listId,
                include: q => q
                    .Include(l => l.User)
                    .Include(l => l.Items).ThenInclude(i => i.Film)
                    .Include(l => l.Items).ThenInclude(i => i.Series),
                enableTracking: false);

            return list == null ? null : MapDetail(list);
        }

        public async Task<UserListSummaryDto> CreateAsync(Guid userId, CreateUserListDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Name))
                throw new InvalidOperationException("Siyahı adı boş ola bilməz.");

            // Free-tier list cap — Pro/ProPlus are unlimited.
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user != null && user.SubscriptionTier == SubscriptionTier.Standard)
            {
                var count = await _listRepo.CountAsync(l => l.UserId == userId);
                if (count >= StandardListLimit)
                    throw new InvalidOperationException("Upgrade to Pro to create more lists.");
            }

            var list = new UserList
            {
                UserId = userId,
                Name = dto.Name.Trim(),
                Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim(),
            };

            await _listRepo.AddAsync(list);
            await _listRepo.SaveChangesAsync();

            await _questService.EvaluateAsync(userId, QuestTriggerType.FirstList);
            return MapSummary(list);
        }

        public async Task UpdateAsync(Guid userId, Guid listId, UpdateUserListDto dto)
        {
            var list = await GetOwnedAsync(listId, userId);
            if (string.IsNullOrWhiteSpace(dto.Name))
                throw new InvalidOperationException("Siyahı adı boş ola bilməz.");

            list.Name = dto.Name.Trim();
            list.Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim();
            list.CoverImageUrl = string.IsNullOrWhiteSpace(dto.CoverImageUrl) ? null : dto.CoverImageUrl.Trim();
            list.UpdatedAt = DateTime.UtcNow;

            _listRepo.Update(list);
            await _listRepo.SaveChangesAsync();
        }

        public async Task DeleteAsync(Guid userId, Guid listId)
        {
            var list = await GetOwnedAsync(listId, userId);
            _listRepo.Delete(list);
            await _listRepo.SaveChangesAsync();
        }

        public async Task<UserListItemDto> AddItemAsync(Guid userId, Guid listId, AddListItemDto dto)
        {
            var list = await GetOwnedAsync(listId, userId);

            var hasFilm = dto.FilmId.HasValue;
            var hasSeries = dto.SeriesId.HasValue;
            if (hasFilm == hasSeries)
                throw new InvalidOperationException("Dəqiq bir film və ya serial göndərilməlidir.");

            if (hasFilm && !await _filmRepo.AnyAsync(f => f.Id == dto.FilmId!.Value))
                throw new KeyNotFoundException("Film tapılmadı.");
            if (hasSeries && !await _seriesRepo.AnyAsync(s => s.Id == dto.SeriesId!.Value))
                throw new KeyNotFoundException("Serial tapılmadı.");

            // Exactly one of FilmId/SeriesId is non-null, so this matches the same content precisely.
            var already = await _itemRepo.AnyAsync(
                i => i.ListId == listId && i.FilmId == dto.FilmId && i.SeriesId == dto.SeriesId);
            if (already)
                throw new InvalidOperationException("Bu məzmun artıq siyahıdadır.");

            var count = await _itemRepo.CountAsync(i => i.ListId == listId);
            var item = new UserListItem
            {
                ListId = listId,
                FilmId = dto.FilmId,
                SeriesId = dto.SeriesId,
                SortOrder = count, // append to the end
            };

            await _itemRepo.AddAsync(item);
            list.UpdatedAt = DateTime.UtcNow;
            _listRepo.Update(list);
            await _itemRepo.SaveChangesAsync();

            var created = await _itemRepo.GetByIdAsync(
                item.Id, include: q => q.Include(i => i.Film).Include(i => i.Series));
            return MapItem(created!);
        }

        public async Task RemoveItemAsync(Guid userId, Guid listId, Guid itemId)
        {
            var list = await GetOwnedAsync(listId, userId);

            var item = await _itemRepo.GetAsync(
                i => i.Id == itemId && i.ListId == listId, enableTracking: true);
            if (item == null)
                throw new KeyNotFoundException("Element tapılmadı.");

            _itemRepo.Delete(item);
            list.UpdatedAt = DateTime.UtcNow;
            _listRepo.Update(list);
            await _itemRepo.SaveChangesAsync();
        }

        public async Task ReorderAsync(Guid userId, Guid listId, ReorderListItemsDto dto)
        {
            var list = await GetOwnedAsync(listId, userId);

            var items = await _itemRepo.GetAllAsync(
                predicate: i => i.ListId == listId, enableTracking: true);

            for (var index = 0; index < dto.ItemIds.Count; index++)
            {
                var it = items.FirstOrDefault(x => x.Id == dto.ItemIds[index]);
                if (it != null) it.SortOrder = index;
            }

            list.UpdatedAt = DateTime.UtcNow;
            _itemRepo.UpdateRange(items);
            await _itemRepo.SaveChangesAsync();
        }

        /* ------------------------------- helpers ------------------------------- */

        private async Task<UserList> GetOwnedAsync(Guid listId, Guid userId)
        {
            var list = await _listRepo.GetByIdAsync(listId, enableTracking: true);
            if (list == null)
                throw new KeyNotFoundException("Siyahı tapılmadı.");
            if (list.UserId != userId)
                throw new UnauthorizedAccessException("Bu siyahını dəyişmək icazəniz yoxdur.");
            return list;
        }

        /// <summary>Explicit cover if set, else the first item's poster (by sort order).</summary>
        private static string? ResolveCover(UserList l)
        {
            if (!string.IsNullOrWhiteSpace(l.CoverImageUrl)) return l.CoverImageUrl;
            var first = (l.Items ?? new List<UserListItem>()).OrderBy(i => i.SortOrder).FirstOrDefault();
            return first?.Film?.PosterUrl ?? first?.Series?.PosterUrl;
        }

        private static UserListSummaryDto MapSummary(UserList l)
        {
            var items = l.Items ?? new List<UserListItem>();
            var contentIds = items
                .Select(i => i.FilmId ?? i.SeriesId ?? Guid.Empty)
                .Where(g => g != Guid.Empty)
                .ToList();
            return new UserListSummaryDto(l.Id, l.Name, ResolveCover(l), items.Count, contentIds);
        }

        private static UserListItemDto MapItem(UserListItem i) => i.FilmId.HasValue
            ? new(i.Id, "film", i.FilmId.Value, i.Film?.Title ?? string.Empty, i.Film?.PosterUrl, i.Film?.ImdbRating, i.SortOrder)
            : new(i.Id, "series", i.SeriesId!.Value, i.Series?.Title ?? string.Empty, i.Series?.PosterUrl, i.Series?.ImdbRating, i.SortOrder);

        private static UserListDetailDto MapDetail(UserList l) => new(
            l.Id,
            l.Name,
            l.Description,
            ResolveCover(l),
            l.UserId,
            l.User?.UserName ?? string.Empty,
            l.CreatedAt,
            (l.Items ?? new List<UserListItem>()).OrderBy(i => i.SortOrder).Select(MapItem).ToList());
    }
}
