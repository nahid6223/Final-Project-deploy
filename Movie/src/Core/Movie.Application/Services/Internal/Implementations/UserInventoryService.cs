using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Movie.Application.Dtos.UserInventory;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Identity;
using Movie.Domain.Models.Store;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class UserInventoryService : IUserInventoryService
    {
        private readonly IUserInventoryRepository _userInventoryRepository;
        private readonly IStoreItemRepository _storeItemRepository;
        private readonly UserManager<AppUser> _userManager;

        public UserInventoryService(
            IUserInventoryRepository userInventoryRepository,
            IStoreItemRepository storeItemRepository,
            UserManager<AppUser> userManager)
        {
            _userInventoryRepository = userInventoryRepository;
            _storeItemRepository = storeItemRepository;
            _userManager = userManager;
        }

        public async Task<List<GetUserInventoryDto>> GetUserInventoryAsync(Guid userId)
        {
            var inventory = await _userInventoryRepository.GetAllAsync(
                predicate: i => i.UserId == userId,
                include: q => q.Include(i => i.StoreItem));

            return inventory.Select(MapToDto).ToList();
        }

        public async Task<GetUserInventoryDto> PurchaseAsync(Guid userId, PurchaseItemDto dto)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null) throw new KeyNotFoundException("İstifadəçi tapılmadı");

            var storeItem = await _storeItemRepository.GetByIdAsync(dto.StoreItemId);
            if (storeItem == null) throw new KeyNotFoundException("Məhsul tapılmadı");

            if (!storeItem.IsActive)
                throw new InvalidOperationException("Bu məhsul artıq satışda deyil");

            // Qayda: mövsümi əşyanı yalnız aktiv olduğu tarixlərdə almaq olar
            var now = DateTime.UtcNow;
            if (storeItem.IsLimited && (storeItem.AvailableFrom > now || storeItem.AvailableUntil < now))
                throw new InvalidOperationException("Bu məhsulun satış müddəti bitib");

            // Qayda: StreakFreeze üçün, artıq bir dənə varsa, yenidən almaq olmaz
            if (storeItem.Type == StoreItemType.StreakFreeze && user.HasStreakFreeze)
                throw new InvalidOperationException("Artıq bir dondurma haqqınız var, əvvəlcə onu istifadə edin");

            if (user.Tokens < storeItem.Price)
                throw new InvalidOperationException("Kifayət qədər jetonunuz yoxdur");

            user.Tokens -= storeItem.Price;

            if (storeItem.Type == StoreItemType.StreakFreeze)
                user.HasStreakFreeze = true;

            await _userManager.UpdateAsync(user);

            var inventoryItem = new UserInventory
            {
                UserId = userId,
                StoreItemId = dto.StoreItemId,
                PurchasedAt = DateTime.UtcNow,
                IsEquipped = false
            };

            await _userInventoryRepository.AddAsync(inventoryItem);
            await _userInventoryRepository.SaveChangesAsync();

            var result = await _userInventoryRepository.GetByIdAsync(
                inventoryItem.Id, include: q => q.Include(i => i.StoreItem));

            return MapToDto(result!);
        }

        public async Task EquipAsync(Guid userId, EquipItemDto dto)
        {
            var itemToEquip = await _userInventoryRepository.GetByIdAsync(
                dto.UserInventoryId,
                include: q => q.Include(i => i.StoreItem),
                enableTracking: true);

            if (itemToEquip == null || itemToEquip.UserId != userId)
                throw new KeyNotFoundException("Əşya tapılmadı");

            // Qayda: eyni tipdən yalnız bir əşya taxıla bilər
            var sameTypeItems = await _userInventoryRepository.GetAllAsync(
                predicate: i => i.UserId == userId && i.IsEquipped,
                include: q => q.Include(i => i.StoreItem));

            foreach (var item in sameTypeItems.Where(i => i.StoreItem.Type == itemToEquip.StoreItem.Type))
            {
                item.IsEquipped = false;
                _userInventoryRepository.Update(item);
            }

            itemToEquip.IsEquipped = true;
            _userInventoryRepository.Update(itemToEquip);

            await _userInventoryRepository.SaveChangesAsync();
        }

        public async Task SetEquippedFrameAsync(Guid userId, Guid? inventoryId)
        {
            // Current frames the user has equipped (unequip these first).
            var equippedFrames = await _userInventoryRepository.GetAllAsync(
                predicate: i => i.UserId == userId && i.IsEquipped,
                include: q => q.Include(i => i.StoreItem),
                enableTracking: true);

            foreach (var f in equippedFrames.Where(i => i.StoreItem.Type == StoreItemType.ProfileFrame))
            {
                f.IsEquipped = false;
                _userInventoryRepository.Update(f);
            }

            if (inventoryId.HasValue)
            {
                var target = await _userInventoryRepository.GetByIdAsync(
                    inventoryId.Value, include: q => q.Include(i => i.StoreItem), enableTracking: true);

                if (target == null || target.UserId != userId)
                    throw new KeyNotFoundException("Əşya tapılmadı");
                if (target.StoreItem.Type != StoreItemType.ProfileFrame)
                    throw new InvalidOperationException("Bu əşya profil çərçivəsi deyil.");

                target.IsEquipped = true;
                _userInventoryRepository.Update(target);
            }

            await _userInventoryRepository.SaveChangesAsync();
        }

        public async Task<string?> GetEquippedFrameNameAsync(Guid userId)
        {
            var equipped = await _userInventoryRepository.GetAllAsync(
                predicate: i => i.UserId == userId && i.IsEquipped,
                include: q => q.Include(i => i.StoreItem));

            return equipped
                .Where(i => i.StoreItem.Type == StoreItemType.ProfileFrame)
                .Select(i => i.StoreItem.Name)
                .FirstOrDefault();
        }

        private static GetUserInventoryDto MapToDto(UserInventory inventory)
        {
            return new GetUserInventoryDto(
                inventory.Id,
                inventory.StoreItemId,
                inventory.StoreItem?.Name ?? string.Empty,
                inventory.StoreItem?.Type ?? default,
                inventory.PurchasedAt,
                inventory.IsEquipped
            );
        }
    }
}
