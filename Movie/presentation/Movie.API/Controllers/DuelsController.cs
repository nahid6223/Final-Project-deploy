using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.Duel;
using Movie.Application.Services.Internal.Interfaces;
using System.Security.Claims;

namespace Movie.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class DuelsController : ControllerBase
    {
        private readonly IDuelService _duelService;

        public DuelsController(IDuelService duelService)
        {
            _duelService = duelService;
        }

        [HttpGet("tournament/{tournamentId}")]
        public async Task<IActionResult> GetByTournament(Guid tournamentId)
        {
            var duels = await _duelService.GetByTournamentAsync(tournamentId);
            return Ok(duels);
        }

        [HttpGet("tournament/{tournamentId}/active-today")]
        public async Task<IActionResult> GetActiveToday(Guid tournamentId)
        {
            var duels = await _duelService.GetActiveTodayAsync(tournamentId);
            return Ok(duels);
        }

        [Authorize(Roles = "Admin")]
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateDuelDto dto)
        {
            var created = await _duelService.CreateAsync(dto);
            return Ok(created);
        }

        [Authorize]
        [HttpPost("vote")]
        public async Task<IActionResult> Vote([FromBody] CreateDuelVoteDto dto)
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            await _duelService.VoteAsync(userId, dto);
            return Ok();
        }
    }
}
