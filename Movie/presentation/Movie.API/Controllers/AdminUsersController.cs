using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.Admin;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Controllers
{
    // User management for the admin panel. Listing + force-deactivation are open to
    // Admin and Moderator; granting/revoking the Moderator role is Admin-only.
    [ApiController]
    [Route("api/admin/users")]
    [Authorize(Roles = "Admin,Moderator")]
    public class AdminUsersController : ControllerBase
    {
        private readonly IAdminUserService _adminUserService;

        public AdminUsersController(IAdminUserService adminUserService)
        {
            _adminUserService = adminUserService;
        }

        [HttpGet]
        public async Task<IActionResult> List([FromQuery] string? search, [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
        {
            var result = await _adminUserService.ListUsersAsync(search, page, pageSize);
            return Ok(result);
        }

        // Admin-only: grant/revoke the Moderator role.
        [Authorize(Roles = "Admin")]
        [HttpPut("{userId}/moderator")]
        public async Task<IActionResult> SetModerator(Guid userId, [FromBody] SetModeratorDto dto)
        {
            await _adminUserService.SetModeratorAsync(userId, dto.IsModerator);
            return NoContent();
        }

        // Admin + Moderator: force-deactivate a user (no password required).
        [HttpPost("{userId}/deactivate")]
        public async Task<IActionResult> Deactivate(Guid userId)
        {
            if (GetCurrentUserId() == userId)
                throw new InvalidOperationException("Öz hesabınızı bu paneldən deaktiv edə bilməzsiniz.");

            await _adminUserService.DeactivateUserAsync(userId);
            return NoContent();
        }

        private Guid GetCurrentUserId() => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
    }
}
