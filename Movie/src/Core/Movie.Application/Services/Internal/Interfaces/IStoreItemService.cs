using Movie.Application.Dtos.StoreItem;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IStoreItemService
    {
        Task<List<GetStoreItemDto>> GetAvailableAsync();
        /// <summary>Every store item, unfiltered (inactive + outside their availability window) — for the admin panel.</summary>
        Task<List<GetStoreItemDto>> GetAllForAdminAsync();
        Task<GetStoreItemDto?> GetByIdAsync(Guid id);
        Task<GetStoreItemDto> CreateAsync(CreateStoreItemDto dto);
        Task UpdateAsync(Guid id, UpdateStoreItemDto dto);
        Task DeleteAsync(Guid id);
    }
}
