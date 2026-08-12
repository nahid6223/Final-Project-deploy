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

            var items = await _storeItemRepository.GetAllAsync(
                predicate: i => i.IsActive && (!i.IsLimited || (i.AvailableFrom <= now && i.AvailableUntil >= now)));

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
            if (dto.IsActive.HasValue) item.IsActive = dto.IsActive.Value;
            if (dto.IsLimited.HasValue) item.IsLimited = dto.IsLimited.Value;
            if (dto.AvailableFrom.HasValue) item.AvailableFrom = dto.AvailableFrom;
            if (dto.AvailableUntil.HasValue) item.AvailableUntil = dto.AvailableUntil;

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
                item.IsSubscriptionExclusive
            );
        }
    }
}
