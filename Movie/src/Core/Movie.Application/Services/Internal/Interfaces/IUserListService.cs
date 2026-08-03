using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Movie.Application.Dtos.UserList;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IUserListService
    {
        Task<List<UserListSummaryDto>> GetMineAsync(Guid userId);
        Task<UserListDetailDto?> GetByIdAsync(Guid listId); // public-by-link: no ownership check
        Task<UserListSummaryDto> CreateAsync(Guid userId, CreateUserListDto dto);
        Task UpdateAsync(Guid userId, Guid listId, UpdateUserListDto dto);
        Task DeleteAsync(Guid userId, Guid listId);
        Task<UserListItemDto> AddItemAsync(Guid userId, Guid listId, AddListItemDto dto);
        Task RemoveItemAsync(Guid userId, Guid listId, Guid itemId);
        Task ReorderAsync(Guid userId, Guid listId, ReorderListItemsDto dto);
    }
}
