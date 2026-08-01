using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.User;
using Movie.Application.Services.Internal.Interfaces;
using System.Security.Claims;

namespace Movie.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class UsersController : ControllerBase
    {
        private readonly IUserProfileService _userProfileService;
        private readonly IStatisticsService _statisticsService;
        private readonly IReviewService _reviewService;

        public UsersController(IUserProfileService userProfileService, IStatisticsService statisticsService, IReviewService reviewService)
        {
            _userProfileService = userProfileService;
            _statisticsService = statisticsService;
            _reviewService = reviewService;
        }

        [HttpGet("me")]
        public async Task<IActionResult> GetMyProfile()
        {
            var userId = GetCurrentUserId();
            var profile = await _userProfileService.GetProfileAsync(userId);
            return Ok(profile);
        }

        // Public profile by id (no auth). Returns only public-safe fields; 404 if not found,
        // 403 if the profile is private and the viewer isn't the owner.
        [HttpGet("{userId}/profile")]
        public async Task<IActionResult> GetPublicProfile(Guid userId)
        {
            var gate = await PrivacyGateAsync(userId);
            if (gate != null) return gate;

            var profile = await _userProfileService.GetPublicProfileAsync(userId);
            if (profile == null) return NotFound();
            return Ok(profile);
        }

        // Public per-user stats (no auth) — same shape as /me/stats, for any profile.
        [HttpGet("{userId}/stats")]
        public async Task<IActionResult> GetUserStats(Guid userId, [FromQuery] string scope = "year", [FromQuery] int? year = null)
        {
            var gate = await PrivacyGateAsync(userId);
            if (gate != null) return gate;

            var stats = await _statisticsService.GetWrappedStatsAsync(userId, scope, year);
            return Ok(stats);
        }

        // Public per-user completed list (no auth) — same shape/params as /me/completed.
        [HttpGet("{userId}/completed")]
        public async Task<IActionResult> GetUserCompleted(
            Guid userId,
            [FromQuery] string scope = "year",
            [FromQuery] int? year = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20,
            [FromQuery] string? contentType = null,
            [FromQuery] string? sortBy = null,
            [FromQuery] int? ratingFilter = null)
        {
            var gate = await PrivacyGateAsync(userId);
            if (gate != null) return gate;

            var result = await _statisticsService.GetCompletedAsync(userId, scope, year, page, pageSize, contentType, sortBy, ratingFilter);
            return Ok(result);
        }

        // Public per-user reviews (no auth) — that user's written reviews, for their profile.
        [HttpGet("{userId}/reviews")]
        public async Task<IActionResult> GetUserReviews(Guid userId, [FromQuery] int page = 1, [FromQuery] int pageSize = 10)
        {
            var gate = await PrivacyGateAsync(userId);
            if (gate != null) return gate;

            var result = await _reviewService.GetByUserAsync(userId, page, pageSize);
            return Ok(result);
        }

        [HttpPut("me")]
        public async Task<IActionResult> UpdateMyProfile([FromBody] UpdateProfileDto dto)
        {
            var userId = GetCurrentUserId();
            await _userProfileService.UpdateProfileAsync(userId, dto);
            return NoContent();
        }

        [HttpGet("me/notification-preferences")]
        public async Task<IActionResult> GetNotificationPreferences()
        {
            var userId = GetCurrentUserId();
            var prefs = await _userProfileService.GetNotificationPreferencesAsync(userId);
            return Ok(prefs);
        }

        [HttpPut("me/notification-preferences")]
        public async Task<IActionResult> UpdateNotificationPreferences([FromBody] UpdateNotificationPreferencesDto dto)
        {
            var userId = GetCurrentUserId();
            await _userProfileService.UpdateNotificationPreferencesAsync(userId, dto);
            return NoContent();
        }

        [Authorize]
        [HttpGet("me/stats")]
        public async Task<IActionResult> GetMyStats([FromQuery] string scope = "year", [FromQuery] int? year = null)
        {
            var userId = GetCurrentUserId();
            var stats = await _statisticsService.GetWrappedStatsAsync(userId, scope, year);
            return Ok(stats);
        }

        [Authorize]
        [HttpGet("me/in-progress-series")]
        public async Task<IActionResult> GetInProgressSeries()
        {
            var userId = GetCurrentUserId();
            var series = await _statisticsService.GetInProgressSeriesAsync(userId);
            return Ok(series);
        }

        [Authorize]
        [HttpGet("me/completed")]
        public async Task<IActionResult> GetCompleted(
            [FromQuery] string scope = "year",
            [FromQuery] int? year = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20,
            [FromQuery] string? contentType = null,
            [FromQuery] string? sortBy = null,
            [FromQuery] int? ratingFilter = null)
        {
            var userId = GetCurrentUserId();
            var result = await _statisticsService.GetCompletedAsync(userId, scope, year, page, pageSize, contentType, sortBy, ratingFilter);
            return Ok(result);
        }

        private Guid GetCurrentUserId()
        {
            var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (userIdClaim == null || !Guid.TryParse(userIdClaim, out var userId))
                throw new UnauthorizedAccessException("İstifadəçi müəyyən edilmədi");

            return userId;
        }

        // Viewer id from the JWT if one was sent, else null (these endpoints allow anonymous).
        private Guid? GetOptionalUserId()
        {
            var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            return Guid.TryParse(claim, out var id) ? id : (Guid?)null;
        }

        // 403 if the target profile is private and the viewer isn't its owner; otherwise null (allowed).
        private async Task<IActionResult?> PrivacyGateAsync(Guid targetUserId)
        {
            if (GetOptionalUserId() == targetUserId) return null;

            if (await _userProfileService.IsProfilePrivateAsync(targetUserId))
                return StatusCode(StatusCodes.Status403Forbidden, new { isPrivate = true, message = "Bu profil gizlidir." });

            return null;
        }
    }
}
