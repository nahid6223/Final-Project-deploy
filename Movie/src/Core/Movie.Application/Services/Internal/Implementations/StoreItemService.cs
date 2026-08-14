using Movie.Application.Dtos.StoreItem;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Store;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class StoreItemService : IStoreItemService
    {
        private readonly IStoreItemRepository _storeItemRepository;

        public StoreItemService(IStoreItemRepository storeItemRepository)
        {
            _storeItemRepository = storeItemRepository;
        }

        public async Task<List<GetStoreItemDto>> GetAvailableAsync()
        {
            var now = DateTime.UtcNow;

            // Seasonal availability window: a null bound means "unbounded", so both null = always
            // available (preserves existing items' behaviour). Evaluated live against UtcNow — the
            // store listing isn't Redis-cached, so items leave/enter their window with no stale cache.
            var items = await _storeItemRepository.GetAllAsync(
                predicate: i => i.IsActive
                    && (i.AvailableFrom == null || i.AvailableFrom <= now)
                    && (i.AvailableUntil == null || i.AvailableUntil >= now));

            return items.Select(MapToDto).ToList();
        }

        public async Task<List<GetStoreItemDto>> GetAllForAdminAsync()
        {
            // No availability/active filter — the admin manages every item, including seasonal ones
            // currently outside their window and deactivated ones.
            var items = await _storeItemRepository.GetAllAsync();
            return items.Select(MapToDto).ToList();
        }

        public async Task<GetStoreItemDto?> GetByIdAsync(Guid id)
        {
            var item = await _storeItemRepository.GetByIdAsync(id);
            return item == null ? null : MapToDto(item);
        }

        public async Task<GetStoreItemDto> CreateAsync(CreateStoreItemDto dto)
        {
            var item = new StoreItem
            {
                Name = dto.Name,
                Description = dto.Description,
                IconUrl = dto.IconUrl,
                Price = dto.Price,
                Type = dto.Type,
                Rarity = dto.Rarity,
                IsLimited = dto.IsLimited,
                AvailableFrom = dto.AvailableFrom,
                AvailableUntil = dto.AvailableUntil,
                IsActive = true
            };

            await _storeItemRepository.AddAsync(item);
            await _storeItemRepository.SaveChangesAsync();

            return MapToDto(item);
        }

        public async Task UpdateAsync(Guid id, UpdateStoreItemDto dto)
        {
            var item = await _storeItemRepository.GetByIdAsync(id, enableTracking: true);
            if (item == null) throw new KeyNotFoundException("Məhsul tapılmadı");

            if (dto.Name != null) item.Name = dto.Name;
            if (dto.Description != null) item.Description = dto.Description;
            if (dto.IconUrl != null) item.IconUrl = dto.IconUrl;
            if (dto.Price.HasValue) item.Price = dto.Price.Value;
            if (dto.Rarity.HasValue) item.Rarity = dto.Rarity.Value;
            if (dto.IsActive.HasValue) item.IsActive = dto.IsActive.Value;
            if (dto.IsLimited.HasValue) item.IsLimited = dto.IsLimited.Value;
            // Seasonal window assigned unconditionally (including null) so an admin can CLEAR a window
            // by blanking the date fields — the admin Store form is the sole writer and always sends both.
            item.AvailableFrom = dto.AvailableFrom;
            item.AvailableUntil = dto.AvailableUntil;

            _storeItemRepository.Update(item);
            await _storeItemRepository.SaveChangesAsync();
        }

        public async Task DeleteAsync(Guid id)
        {
            var item = await _storeItemRepository.GetByIdAsync(id, enableTracking: true);
            if (item == null) throw new KeyNotFoundException("Məhsul tapılmadı");

            _storeItemRepository.Delete(item);
            await _storeItemRepository.SaveChangesAsync();
        }

        private static GetStoreItemDto MapToDto(StoreItem item)
        {
            return new GetStoreItemDto(
                item.Id,
                item.Name,
                item.Description,
                item.IconUrl,
                item.Price,
                item.Type,
                item.IsActive,
                item.IsLimited,
                item.AvailableFrom,
                item.AvailableUntil,
                item.IsSubscriptionExclusive,
                item.Rarity
            );
        }
    }
}
