using Microsoft.EntityFrameworkCore;
using Movie.Application.Common;
using Movie.Application.Dtos.Country;
using Movie.Application.Services.External.Interfaces;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Content;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    
        public class CountryService : ICountryService
        {
            private readonly ICountryRepository _countryRepository;
            private readonly IWatchHistoryRepository _watchHistoryRepository;
            private readonly ICacheService _cache;

            public CountryService(
                ICountryRepository countryRepository,
                IWatchHistoryRepository watchHistoryRepository,
                ICacheService cache)
            {
                _countryRepository = countryRepository;
                _watchHistoryRepository = watchHistoryRepository;
                _cache = cache;
            }

            public async Task<List<GetCountryDto>> GetAllAsync()
            {
                // Country data rarely changes and this listing has no filters, so a single
                // key with a long TTL is enough; writes below call BumpVersionAsync to invalidate.
                return await _cache.GetOrSetAsync(CacheEntities.Countries, "all", TimeSpan.FromMinutes(60), async () =>
                {
                    var countries = await _countryRepository.GetAllAsync();
                    return countries.Select(MapToDto).ToList();
                });
            }

            public async Task<GetCountryDto?> GetByIdAsync(Guid id)
            {
                var country = await _countryRepository.GetByIdAsync(id);
                return country == null ? null : MapToDto(country);
            }

            public async Task<GetCountryDto> CreateAsync(CreateCountryDto dto)
            {
                var country = new Country
                {
                    Name = dto.Name,
                    Code = dto.Code,
                    FlagUrl = dto.FlagUrl,
                    Latitude = dto.Latitude,
                    Longitude = dto.Longitude
                };

                await _countryRepository.AddAsync(country);
                await _countryRepository.SaveChangesAsync();
                await _cache.BumpVersionAsync(CacheEntities.Countries);

                return MapToDto(country);
            }

        public async Task UpdateAsync(Guid id, UpdateCountryDto dto)
        {
            var country = await _countryRepository.GetByIdAsync(id, enableTracking: true);

            if (country is null)
                throw new KeyNotFoundException("Ölkə tapılmadı.");

            if (dto.Name != null) country.Name = dto.Name;
            if (dto.Code != null) country.Code = dto.Code;
            if (dto.FlagUrl != null) country.FlagUrl = dto.FlagUrl;
            if (dto.Latitude != null) country.Latitude = dto.Latitude;
            if (dto.Longitude != null) country.Longitude = dto.Longitude;

            _countryRepository.Update(country);
            await _countryRepository.SaveChangesAsync();
            await _cache.BumpVersionAsync(CacheEntities.Countries);
        }

        public async Task DeleteAsync(Guid id)
            {
                var country = await _countryRepository.GetByIdAsync(id, enableTracking: true);
                if (country == null) throw new KeyNotFoundException("Ölkə tapılmadı");

                _countryRepository.Delete(country);
                await _countryRepository.SaveChangesAsync();
                await _cache.BumpVersionAsync(CacheEntities.Countries);
            }

            public async Task<List<GetCountryWithUnlockStatusDto>> GetAllWithUnlockStatusAsync(Guid userId)
            {
                var countries = await _countryRepository.GetAllAsync();
                var unlockedCountryIds = await GetUnlockedCountryIdsAsync(userId);

                return countries.Select(c => new GetCountryWithUnlockStatusDto(
                    c.Id,
                    c.Name,
                    c.Code,
                    c.FlagUrl,
                    c.Latitude,
                    c.Longitude,
                    unlockedCountryIds.Contains(c.Id)
                )).ToList();
            }

            public async Task<MapStatsDto> GetMapStatsAsync(Guid userId)
            {
                var totalCountries = await _countryRepository.CountAsync();
                var unlockedCountryIds = await GetUnlockedCountryIdsAsync(userId);
                var mostWatchedCountryName = await GetMostWatchedCountryNameAsync(userId);

                return new MapStatsDto(
                    totalCountries,
                    unlockedCountryIds.Count,
                    mostWatchedCountryName
                );
            }

            private async Task<HashSet<Guid>> GetUnlockedCountryIdsAsync(Guid userId)
            {
                var completedHistories = await _watchHistoryRepository.GetAllAsync(
                    predicate: w => w.UserId == userId && w.IsCompleted,
                    include: q => q
                        .Include(w => w.Film)
                        .Include(w => w.Episode)
                            .ThenInclude(e => e!.Season)
                                .ThenInclude(s => s.Series));

                var countryIds = new HashSet<Guid>();

                foreach (var history in completedHistories)
                {
                    if (history.Film != null)
                        countryIds.Add(history.Film.CountryId);
                    else if (history.Episode?.Season?.Series != null)
                        countryIds.Add(history.Episode.Season.Series.CountryId);
                }

                return countryIds;
            }

            private async Task<string?> GetMostWatchedCountryNameAsync(Guid userId)
            {
                var completedHistories = await _watchHistoryRepository.GetAllAsync(
                    predicate: w => w.UserId == userId && w.IsCompleted,
                    include: q => q
                        .Include(w => w.Film)
                            .ThenInclude(f => f!.Country)
                        .Include(w => w.Episode)
                            .ThenInclude(e => e!.Season)
                                .ThenInclude(s => s.Series)
                                    .ThenInclude(s => s.Country));

                var countryNames = new List<string>();

                foreach (var history in completedHistories)
                {
                    if (history.Film?.Country != null)
                        countryNames.Add(history.Film.Country.Name);
                    else if (history.Episode?.Season?.Series?.Country != null)
                        countryNames.Add(history.Episode.Season.Series.Country.Name);
                }

                return countryNames
                    .GroupBy(name => name)
                    .OrderByDescending(g => g.Count())
                    .Select(g => g.Key)
                    .FirstOrDefault();
            }

            private static GetCountryDto MapToDto(Country country)
            {
                return new GetCountryDto(
                    country.Id,
                    country.Name,
                    country.Code,
                    country.FlagUrl,
                    country.Latitude,
                    country.Longitude
                );
            }
        }
    
}
