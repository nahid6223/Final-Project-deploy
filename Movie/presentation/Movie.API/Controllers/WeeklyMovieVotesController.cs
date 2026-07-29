using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.WeeklyMovieVote;
using Movie.Application.Services.Internal.Interfaces;
using System.Security.Claims;

namespace Movie.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class WeeklyMovieVotesController : ControllerBase
    {
        private readonly IWeeklyMovieVoteService _weeklyMovieVoteService;

        public WeeklyMovieVotesController(IWeeklyMovieVoteService weeklyMovieVoteService)
        {
            _weeklyMovieVoteService = weeklyMovieVoteService;
        }

        [Authorize]
        [HttpPost]
        public async Task<IActionResult> Vote([FromBody] CreateWeeklyMovieVoteDto dto)
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var result = await _weeklyMovieVoteService.VoteAsync(userId, dto);
            return Ok(result);
        }

        // Current user's vote for this week (or 200 + null if they haven't voted).
        // The client uses this as the sole source of truth for the voted/locked state.
        [Authorize]
        [HttpGet("mine/current")]
        public async Task<IActionResult> GetMyCurrentVote()
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var vote = await _weeklyMovieVoteService.GetMyCurrentVoteAsync(userId);
            return Ok(vote);
        }

        [HttpGet("results")]
        public async Task<IActionResult> GetPastResults()
        {
            var results = await _weeklyMovieVoteService.GetPastResultsAsync();
            return Ok(results);
        }

        [HttpGet("results/current")]
        public async Task<IActionResult> GetCurrentWeekWinner()
        {
            var result = await _weeklyMovieVoteService.GetCurrentWeekWinnerAsync();
            if (result == null) return NotFound();
            return Ok(result);
        }

        [HttpGet("candidates")]
        public async Task<IActionResult> GetCandidates([FromQuery] Guid userId)
        {
            var candidates = await _weeklyMovieVoteService.GetCandidatesAsync(userId);
            return Ok(candidates);
        }
    }
}