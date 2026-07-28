using Movie.Application.Dtos.UserInventory;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IUserInventoryService
    {
        Task<List<GetUserInventoryDto>> GetUserInventoryAsync(Guid userId);
        Task<GetUserInventoryDto> PurchaseAsync(Guid userId, PurchaseItemDto dto);
        Task EquipAsync(Guid userId, EquipItemDto dto);
    }
}
