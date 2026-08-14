using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Movie.Application.Dtos.UserInventory;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Application.Settings;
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

            // Subscription-exclusive items (e.g. the Pro Plus frame) are granted by tier, never bought.
            if (storeItem.IsSubscriptionExclusive)
                throw new InvalidOperationException("Bu əşya yalnız abunəliklə əldə edilir, jetonla alınmır.");

            // Defense in depth: a time-limited item can only be bought inside its availability window,
            // even if the client somehow still shows it. Null bounds mean "unbounded" (always available),
            // mirroring the store-listing filter exactly.
            var now = DateTime.UtcNow;
            if ((storeItem.AvailableFrom != null && storeItem.AvailableFrom > now)
                || (storeItem.AvailableUntil != null && storeItem.AvailableUntil < now))
                throw new InvalidOperationException("This item isn't available right now.");

            // Qayda: StreakFreeze üçün, artıq bir dənə varsa, yenidən almaq olmaz
            if (storeItem.Type == StoreItemType.StreakFreeze && user.HasStreakFreeze)
                throw new InvalidOperationException("Artıq bir dondurma haqqınız var, əvvəlcə onu istifadə edin");

            // Pro Plus gets a server-enforced discount — the client never supplies a price.
            var price = SubscriptionPolicy.EffectiveStorePrice(user, storeItem.Price);

            if (user.Tokens < price)
                throw new InvalidOperationException("Kifayət qədər jetonunuz yoxdur");

            user.Tokens -= price;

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

            // Toggle: re-equipping the currently-equipped item UNEQUIPS it, leaving that category
            // (frame / colour / emoji / accessory) with nothing equipped.
            if (itemToEquip.IsEquipped)
            {
                itemToEquip.IsEquipped = false;
                _userInventoryRepository.Update(itemToEquip);
                await _userInventoryRepository.SaveChangesAsync();
                return;
            }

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

        public async Task ReconcileSubscriptionFrameAsync(Guid userId, SubscriptionTier tier)
        {
            // The exclusive frame is the ProfileFrame StoreItem flagged subscription-exclusive.
            var frameItem = await _storeItemRepository.GetAsync(
                i => i.IsSubscriptionExclusive && i.Type == StoreItemType.ProfileFrame);
            if (frameItem == null) return; // not seeded yet — nothing to reconcile

            var owned = await _userInventoryRepository.GetAsync(
                i => i.UserId == userId && i.StoreItemId == frameItem.Id, enableTracking: true);

            if (tier == SubscriptionTier.ProPlus)
            {
                if (owned != null) return; // already granted

                // Auto-equip only if the user has no frame equipped, so we never clobber a choice.
                var hasEquippedFrame = (await _userInventoryRepository.GetAllAsync(
                    predicate: i => i.UserId == userId && i.IsEquipped,
                    include: q => q.Include(i => i.StoreItem)))
                    .Any(i => i.StoreItem.Type == StoreItemType.ProfileFrame);

                await _userInventoryRepository.AddAsync(new UserInventory
                {
                    UserId = userId,
                    StoreItemId = frameItem.Id,
                    PurchasedAt = DateTime.UtcNow,
                    IsEquipped = !hasEquippedFrame,
                });
                await _userInventoryRepository.SaveChangesAsync();
            }
            else
            {
                // Downgrade/cancel: revoke the exclusive frame entirely (deleting the row also
                // "unequips" it — GetEquippedFrameNameAsync will no longer return it).
                if (owned == null) return;
                _userInventoryRepository.Delete(owned);
                await _userInventoryRepository.SaveChangesAsync();
            }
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

        public async Task<string?> GetEquippedTextColorNameAsync(Guid userId)
        {
            var equipped = await _userInventoryRepository.GetAllAsync(
                predicate: i => i.UserId == userId && i.IsEquipped,
                include: q => q.Include(i => i.StoreItem));

            return equipped
                .Where(i => i.StoreItem.Type == StoreItemType.TextColor)
                .Select(i => i.StoreItem.Name)
                .FirstOrDefault();
        }

        public async Task<Dictionary<Guid, string?>> GetEquippedTextColorNamesAsync(IEnumerable<Guid> userIds)
        {
            var ids = userIds.Distinct().ToList();
            if (ids.Count == 0) return new Dictionary<Guid, string?>();

            var equipped = await _userInventoryRepository.GetAllAsync(
                predicate: i => ids.Contains(i.UserId) && i.IsEquipped,
                include: q => q.Include(i => i.StoreItem));

            return equipped
                .Where(i => i.StoreItem.Type == StoreItemType.TextColor)
                .GroupBy(i => i.UserId)
                .ToDictionary(g => g.Key, g => (string?)g.Select(i => i.StoreItem.Name).FirstOrDefault());
        }

        public async Task<string?> GetEquippedEmojiAsync(Guid userId)
        {
            var equipped = await _userInventoryRepository.GetAllAsync(
                predicate: i => i.UserId == userId && i.IsEquipped,
                include: q => q.Include(i => i.StoreItem));

            // Emoji items store the glyph itself in IconUrl.
            return equipped
                .Where(i => i.StoreItem.Type == StoreItemType.Emoji)
                .Select(i => i.StoreItem.IconUrl)
                .FirstOrDefault();
        }

        public async Task<string?> GetEquippedAccessoryNameAsync(Guid userId)
        {
            var equipped = await _userInventoryRepository.GetAllAsync(
                predicate: i => i.UserId == userId && i.IsEquipped,
                include: q => q.Include(i => i.StoreItem));

            return equipped
                .Where(i => i.StoreItem.Type == StoreItemType.Accessory)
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
