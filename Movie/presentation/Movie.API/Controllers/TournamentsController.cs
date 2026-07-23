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
    }
}
