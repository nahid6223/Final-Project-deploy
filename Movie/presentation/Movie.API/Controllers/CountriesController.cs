using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.Country;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class CountriesController : ControllerBase
    {
        private readonly ICountryService _countryService;

        public CountriesController(ICountryService countryService)
        {
            _countryService = countryService;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var countries = await _countryService.GetAllAsync();
            return Ok(countries);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(Guid id)
        {
            var country = await _countryService.GetByIdAsync(id);
            if (country == null) return NotFound();
            return Ok(country);
        }

        [Authorize(Roles = "Admin")]
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateCountryDto dto)
        {
            var created = await _countryService.CreateAsync(dto);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
        }

        [Authorize(Roles = "Admin")]
        [HttpPut("{id}")]
        public async Task<IActionResult> Update(Guid id, [FromBody] UpdateCountryDto dto)
        {
            await _countryService.UpdateAsync(id, dto);
            return NoContent();
        }

        [Authorize(Roles = "Admin")]
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(Guid id)
        {
            await _countryService.DeleteAsync(id);
            return NoContent();
        }

        [HttpGet("with-unlock-status/{userId}")]
        public async Task<IActionResult> GetAllWithUnlockStatus(Guid userId)
        {
            var countries = await _countryService.GetAllWithUnlockStatusAsync(userId);
            return Ok(countries);
        }

        [HttpGet("map-stats/{userId}")]
        public async Task<IActionResult> GetMapStats(Guid userId)
        {
            var stats = await _countryService.GetMapStatsAsync(userId);
            return Ok(stats);
        }
    }
}
