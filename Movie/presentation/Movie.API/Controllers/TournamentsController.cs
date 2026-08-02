using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.Tournament;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class TournamentsController : ControllerBase
    {
        private readonly ITournamentService _tournamentService;

        public TournamentsController(ITournamentService tournamentService)
        {
            _tournamentService = tournamentService;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var tournaments = await _tournamentService.GetAllAsync();
            return Ok(tournaments);
        }

        [HttpGet("active")]
        public async Task<IActionResult> GetActive()
        {
            var tournament = await _tournamentService.GetActiveAsync();
            if (tournament == null) return NotFound();
            return Ok(tournament);
        }

        [Authorize(Roles = "Admin")]
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateTournamentDto dto)
        {
            var created = await _tournamentService.CreateAsync(dto);
            return Ok(created);
        }

        // Admin: auto-build a new tournament (top-N films → shuffled Round 1). Body optional.
        [Authorize(Roles = "Admin")]
        [HttpPost("start")]
        public async Task<IActionResult> Start([FromBody] StartTournamentDto? dto)
        {
            var created = await _tournamentService.StartNewTournamentAsync(dto ?? new StartTournamentDto(null, null, null));
            return Ok(created);
        }

        // Admin: end/deactivate a tournament so a new one can be started.
        [Authorize(Roles = "Admin")]
        [HttpPost("{id}/cancel")]
        public async Task<IActionResult> Cancel(Guid id)
        {
            await _tournamentService.CancelAsync(id);
            return NoContent();
        }

        // Admin: permanently delete a non-active tournament (and its duels/votes).
        [Authorize(Roles = "Admin")]
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(Guid id)
        {
            await _tournamentService.DeleteAsync(id);
            return NoContent();
        }
    }
}
