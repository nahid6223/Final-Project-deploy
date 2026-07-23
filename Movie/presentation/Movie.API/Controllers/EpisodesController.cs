using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.Episode;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Controllers
{
    [ApiController]
    [Route("api")]
    public class EpisodesController : ControllerBase
    {
        private readonly IEpisodeService _episodeService;

        public EpisodesController(IEpisodeService episodeService)
        {
            _episodeService = episodeService;
        }

        [HttpGet("seasons/{seasonId}/episodes")]
        public async Task<IActionResult> GetBySeason(Guid seasonId)
        {
            var episodes = await _episodeService.GetBySeasonIdAsync(seasonId);
            return Ok(episodes);
        }

        [HttpGet("episodes/{id}")]
        public async Task<IActionResult> GetById(Guid id)
        {
            var episode = await _episodeService.GetByIdAsync(id);
            if (episode == null) return NotFound();
            return Ok(episode);
        }

        [Authorize(Roles = "Admin")]
        [HttpPost("seasons/{seasonId}/episodes")]
        public async Task<IActionResult> Create(Guid seasonId, [FromBody] CreateEpisodeDto dto)
        {
            // Diqqət: dto-dakı SeasonId ilə route-dakı seasonId eyni olmalıdır
            var created = await _episodeService.CreateAsync(dto with { SeasonId = seasonId });
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
        }

        [Authorize(Roles = "Admin")]
        [HttpPut("episodes/{id}")]
        public async Task<IActionResult> Update(Guid id, [FromBody] UpdateEpisodeDto dto)
        {
            await _episodeService.UpdateAsync(id, dto);
            return NoContent();
        }

        [Authorize(Roles = "Admin")]
        [HttpDelete("episodes/{id}")]
        public async Task<IActionResult> Delete(Guid id)
        {
            await _episodeService.DeleteAsync(id);
            return NoContent();
        }
    }
}
