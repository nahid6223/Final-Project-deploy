using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.WatchHistory;
using Movie.Application.Services.Internal.Interfaces;
using System.Security.Claims;

namespace Movie.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class WatchHistoriesController : ControllerBase
    {
        private readonly IWatchHistoryService _watchHistoryService;

        public WatchHistoriesController(IWatchHistoryService watchHistoryService)
        {
            _watchHistoryService = watchHistoryService;
        }

        [HttpGet("user/{userId}")]
        public async Task<IActionResult> GetUserHistory(Guid userId)
        {
            var history = await _watchHistoryService.GetUserHistoryAsync(userId);
            return Ok(history);
        }

        [HttpGet("user/{userId}/total-minutes")]
        public async Task<IActionResult> GetTotalWatchedMinutes(Guid userId)
        {
            var totalMinutes = await _watchHistoryService.GetTotalWatchedMinutesAsync(userId);
            return Ok(new { totalMinutes });
        }

        [Authorize]
        [HttpPost]
        public async Task<IActionResult> CreateOrUpdate([FromBody] CreateWatchHistoryDto dto)
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var result = await _watchHistoryService.CreateOrUpdateAsync(userId, dto);
            return Ok(result);
        }

        [HttpGet("user/{userId}/genre-stats")]
        public async Task<IActionResult> GetGenreStats(Guid userId)
        {
            var stats = await _watchHistoryService.GetGenreStatsAsync(userId);
            return Ok(stats);
        }

        [HttpGet("user/{userId}/summary")]
        public async Task<IActionResult> GetSummary(Guid userId)
        {
            var result = await _watchHistoryService.GetWatchSummaryAsync(userId);
            return Ok(result);
        }

        [HttpGet("user/{userId}/continue-watching")]
        public async Task<IActionResult> GetContinueWatching(Guid userId, [FromQuery] int take = 20)
        {
            var result = await _watchHistoryService.GetContinueWatchingAsync(userId, take);
            return Ok(result);
        }

        // IDOR-safe: userId from JWT. Position-based continue-watching (PositionSeconds > 0, not completed).
        [Authorize]
        [HttpGet("me/continue-watching")]
        public async Task<IActionResult> GetMyContinueWatching([FromQuery] int take = 20)
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var result = await _watchHistoryService.GetContinueWatchingAsync(userId, take);
            return Ok(result);
        }

        // Silent playback-position save. IDOR-safe: userId from JWT. Never touches IsCompleted/WatchCount.
        [Authorize]
        [HttpPost("progress")]
        public async Task<IActionResult> SaveProgress([FromBody] SaveProgressDto dto)
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            await _watchHistoryService.SaveProgressAsync(userId, dto);
            return NoContent();
        }

        // Un-mark watched (reverse a "Watched" decision). IDOR-safe: userId from JWT.
        [Authorize]
        [HttpPost("unwatch")]
        public async Task<IActionResult> Unwatch([FromBody] UnwatchDto dto)
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            await _watchHistoryService.UnwatchAsync(userId, dto);
            return NoContent();
        }
    }
}
    

