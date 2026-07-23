using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.Season;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Controllers
{
    [ApiController]
    [Route("api")]
    public class SeasonsController : ControllerBase
    {
        private readonly ISeasonService _seasonService;

        public SeasonsController(ISeasonService seasonService)
        {
            _seasonService = seasonService;
        }

        [HttpGet("series/{seriesId}/seasons")]
        public async Task<IActionResult> GetBySeries(Guid seriesId)
        {
            var seasons = await _seasonService.GetBySeriesIdAsync(seriesId);
            return Ok(seasons);
        }

        [HttpGet("seasons/{id}")]
        public async Task<IActionResult> GetById(Guid id)
        {
            var season = await _seasonService.GetByIdAsync(id);
            if (season == null) return NotFound();
            return Ok(season);
        }

        [Authorize(Roles = "Admin")]
        [HttpPost("series/{seriesId}/seasons")]
        public async Task<IActionResult> Create(Guid seriesId, [FromBody] CreateSeasonRequestDto request)
        {
            var dto = new CreateSeasonDto(request.SeasonNumber, seriesId);
            var created = await _seasonService.CreateAsync(dto);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
        }

        [Authorize(Roles = "Admin")]
        [HttpDelete("seasons/{id}")]
        public async Task<IActionResult> Delete(Guid id)
        {
            await _seasonService.DeleteAsync(id);
            return NoContent();
        }
    }
}
