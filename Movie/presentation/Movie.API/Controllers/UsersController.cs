using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.API.Common;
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
        private readonly IFollowService _followService;
        private readonly IFileStorageService _files;

        public UsersController(
            IUserProfileService userProfileService,
            IStatisticsService statisticsService,
            IReviewService reviewService,
            IFollowService followService,
            IFileStorageService files)
        {
            _userProfileService = userProfileService;
            _statisticsService = statisticsService;
            _reviewService = reviewService;
            _followService = followService;
            _files = files;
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

            var profile = await _userProfileService.GetPublicProfileAsync(userId, GetOptionalUserId());
            if (profile == null) return NotFound();
            return Ok(profile);
        }

        // Minimal public identity — deliberately NOT privacy-gated. Returns only
        // username, avatar, and IsFollowedByMe so a private profile can still be
        // recognized and followed (the full profile stays gated).
        [HttpGet("{userId}/minimal-profile")]
        public async Task<IActionResult> GetMinimalProfile(Guid userId)
        {
            var profile = await _userProfileService.GetMinimalProfileAsync(userId, GetOptionalUserId());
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

        // Follow a user (JWT-scoped: the follower is always the caller).
        [Authorize]
        [HttpPost("{userId}/follow")]
        public async Task<IActionResult> Follow(Guid userId)
        {
            await _followService.FollowAsync(GetCurrentUserId(), userId);
            return NoContent();
        }

        // Unfollow a user.
        [Authorize]
        [HttpDelete("{userId}/follow")]
        public async Task<IActionResult> Unfollow(Guid userId)
        {
            await _followService.UnfollowAsync(GetCurrentUserId(), userId);
            return NoContent();
        }

        // Users who follow {userId} (privacy-gated like the rest of the profile).
        [HttpGet("{userId}/followers")]
        public async Task<IActionResult> GetFollowers(Guid userId, [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
        {
            var gate = await PrivacyGateAsync(userId);
            if (gate != null) return gate;

            var result = await _followService.GetFollowersAsync(userId, GetOptionalUserId(), page, pageSize);
            return Ok(result);
        }

        // Users {userId} follows.
        [HttpGet("{userId}/following")]
        public async Task<IActionResult> GetFollowing(Guid userId, [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
        {
            var gate = await PrivacyGateAsync(userId);
            if (gate != null) return gate;

            var result = await _followService.GetFollowingAsync(userId, GetOptionalUserId(), page, pageSize);
            return Ok(result);
        }

        [HttpPut("me")]
        public async Task<IActionResult> UpdateMyProfile([FromBody] UpdateProfileDto dto)
        {
            var userId = GetCurrentUserId();
            await _userProfileService.UpdateProfileAsync(userId, dto);
            return NoContent();
        }

        // Upload a new profile picture to S3 and return its public URL. Image-only (≤5MB).
        // Persistence of the URL stays in PUT /me (the client sends it back), so username/frame
        // save together. IDOR-safe: always the caller's own avatar prefix.
        [Authorize]
        [HttpPost("me/avatar")]
        [RequestSizeLimit(6 * 1024 * 1024)]
        public async Task<IActionResult> UploadAvatar(IFormFile file)
        {
            GetCurrentUserId(); // ensure authenticated
            var url = await UploadHelper.UploadAsync(_files, file, "avatars", allowVideo: false);
            return Ok(url);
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

        // 403 if the target profile is private and the viewer is neither its owner nor a
        // follower; otherwise null (allowed). Public profiles are always allowed.
        private async Task<IActionResult?> PrivacyGateAsync(Guid targetUserId)
        {
            var viewerId = GetOptionalUserId();
            if (viewerId == targetUserId) return null; // owner

            if (!await _userProfileService.IsProfilePrivateAsync(targetUserId))
                return null; // public

            // Private: followers may still view it.
            if (viewerId != null && await _followService.IsFollowingAsync(viewerId.Value, targetUserId))
                return null;

            return StatusCode(StatusCodes.Status403Forbidden, new { isPrivate = true, message = "Bu profil gizlidir." });
        }
    }
}
