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

        // Distinct dates (yyyy-MM-dd, UTC) the caller completed something, over the last `days` days.
        // Powers the /streak page day strip. IDOR-safe: userId from JWT.
        [Authorize]
        [HttpGet("me/watch-dates")]
        public async Task<IActionResult> GetMyWatchDates(
            [FromQuery] int days = 30, [FromQuery] DateTime? from = null, [FromQuery] DateTime? to = null)
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var dates = await _watchHistoryService.GetWatchedDatesAsync(userId, days, from, to);
            return Ok(dates);
        }

        // Titles the caller completed on a specific day (yyyy-MM-dd). Powers the /streak calendar's
        // day-click popover. IDOR-safe: userId from JWT.
        [Authorize]
        [HttpGet("me/watched-on")]
        public async Task<IActionResult> GetMyWatchedOn([FromQuery] DateTime date)
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var items = await _watchHistoryService.GetWatchedOnAsync(userId, date);
            return Ok(items);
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

        // ---- Episode-level watch tracking (series detail UI). All IDOR-safe: userId from JWT. ----

        // Flip a single episode's watched state; returns the new state.
        [Authorize]
        [HttpPost("episode/{episodeId}/toggle")]
        public async Task<IActionResult> ToggleEpisode(Guid episodeId)
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var isCompleted = await _watchHistoryService.ToggleEpisodeAsync(userId, episodeId);
            return Ok(new EpisodeWatchStateDto(isCompleted));
        }

        // Bulk mark/unmark all episodes in a season (single round-trip, not N calls).
        [Authorize]
        [HttpPost("season/{seasonId}/toggle")]
        public async Task<IActionResult> ToggleSeason(Guid seasonId, [FromBody] SetWatchedDto dto)
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var state = await _watchHistoryService.SetSeasonWatchedAsync(userId, seasonId, dto.Watched);
            return Ok(state);
        }

        // Bulk mark/unmark all episodes across all seasons of a series (cascade from the series button).
        [Authorize]
        [HttpPost("series/{seriesId}/toggle")]
        public async Task<IActionResult> ToggleSeries(Guid seriesId, [FromBody] SetWatchedDto dto)
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var state = await _watchHistoryService.SetSeriesWatchedAsync(userId, seriesId, dto.Watched);
            return Ok(state);
        }

        // Current aggregate watched state for a series (episode Total + completed Watched).
        [Authorize]
        [HttpGet("me/series/{seriesId}/state")]
        public async Task<IActionResult> GetSeriesWatchState(Guid seriesId)
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var state = await _watchHistoryService.GetSeriesWatchStateAsync(userId, seriesId);
            return Ok(state);
        }
    }
}
    

