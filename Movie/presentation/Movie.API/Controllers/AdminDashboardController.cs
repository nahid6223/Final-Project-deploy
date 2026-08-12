using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Controllers
{
    // Read-only analytics for the admin dashboard. Admin-only (stricter than user management,
    // which also allows Moderator) — dashboard metrics are business/financial data.
    [ApiController]
    [Route("api/admin/dashboard")]
    [Authorize(Roles = "Admin")]
    public class AdminDashboardController : ControllerBase
    {
        private readonly IAdminDashboardService _dashboard;

        public AdminDashboardController(IAdminDashboardService dashboard)
        {
            _dashboard = dashboard;
        }

        // KPI summary cards.
        [HttpGet("stats")]
        public async Task<IActionResult> GetStats() => Ok(await _dashboard.GetStatsAsync());

        // Daily new-signup counts for the last `days` days (zero-filled).
        [HttpGet("user-growth")]
        public async Task<IActionResult> GetUserGrowth([FromQuery] int days = 30) =>
            Ok(await _dashboard.GetUserGrowthAsync(days));

        // User counts by subscription tier.
        [HttpGet("subscription-distribution")]
        public async Task<IActionResult> GetSubscriptionDistribution() =>
            Ok(await _dashboard.GetSubscriptionDistributionAsync());

        // Most-watched genres (completed watch history).
        [HttpGet("genre-popularity")]
        public async Task<IActionResult> GetGenrePopularity([FromQuery] int take = 8) =>
            Ok(await _dashboard.GetGenrePopularityAsync(take));

        [HttpGet("recent-users")]
        public async Task<IActionResult> GetRecentUsers([FromQuery] int take = 8) =>
            Ok(await _dashboard.GetRecentUsersAsync(take));

        [HttpGet("recent-content")]
        public async Task<IActionResult> GetRecentContent([FromQuery] int take = 8) =>
            Ok(await _dashboard.GetRecentContentAsync(take));

        [HttpGet("recent-subscriptions")]
        public async Task<IActionResult> GetRecentSubscriptions([FromQuery] int take = 8) =>
            Ok(await _dashboard.GetRecentSubscriptionsAsync(take));

        // Current MRR + a per-day revenue trend for the last `days` days (only populates going forward).
        [HttpGet("mrr")]
        public async Task<IActionResult> GetMrr([FromQuery] int days = 30) =>
            Ok(await _dashboard.GetMrrAsync(days));
    }
}
