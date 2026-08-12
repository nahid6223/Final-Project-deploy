using Movie.Application.Dtos.UserInventory;
using Movie.Domain.Enums;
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

        /// <summary>
        /// Equip a ProfileFrame the user owns (unequipping any other frame), or unequip all frames
        /// when <paramref name="inventoryId"/> is null. Used by the Edit Profile modal via the profile update.
        /// </summary>
        Task SetEquippedFrameAsync(Guid userId, Guid? inventoryId);

        /// <summary>Name of the user's currently-equipped ProfileFrame, or null if none.</summary>
        Task<string?> GetEquippedFrameNameAsync(Guid userId);

        /// <summary>
        /// Grant (Pro Plus) or revoke (any other tier) the exclusive subscription profile frame,
        /// keeping the user's inventory in sync with their current tier. Idempotent.
        /// </summary>
        Task ReconcileSubscriptionFrameAsync(Guid userId, SubscriptionTier tier);
    }
}
