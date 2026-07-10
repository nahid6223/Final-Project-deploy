using Movie.Application.Dtos.Country;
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

        public CountryService(ICountryRepository countryRepository)
        {
            _countryRepository = countryRepository;
        }

        public async Task<List<GetCountryDto>> GetAllAsync()
        {
            var countries = await _countryRepository.GetAllAsync();
            return countries.Select(MapToDto).ToList();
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

            return MapToDto(country);
        }

        public async Task UpdateAsync(Guid id, UpdateCountryDto dto)
        {
            var country = await _countryRepository.GetByIdAsync(id, enableTracking: true);
            if (country == null) throw new KeyNotFoundException("Ölkə tapılmadı");

            country.Name = dto.Name;
            country.Code = dto.Code;
            country.FlagUrl = dto.FlagUrl;
            country.Latitude = dto.Latitude;
            country.Longitude = dto.Longitude;

            _countryRepository.Update(country);
            await _countryRepository.SaveChangesAsync();
        }

        public async Task DeleteAsync(Guid id)
        {
            var country = await _countryRepository.GetByIdAsync(id, enableTracking: true);
            if (country == null) throw new KeyNotFoundException("Ölkə tapılmadı");

            _countryRepository.Delete(country);
            await _countryRepository.SaveChangesAsync();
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
