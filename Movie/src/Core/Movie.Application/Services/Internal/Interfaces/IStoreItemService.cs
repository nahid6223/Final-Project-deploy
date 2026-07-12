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
        Task<GetStoreItemDto?> GetByIdAsync(Guid id);
        Task<GetStoreItemDto> CreateAsync(CreateStoreItemDto dto);
        Task UpdateAsync(Guid id, UpdateStoreItemDto dto);
        Task DeleteAsync(Guid id);
    }
}
