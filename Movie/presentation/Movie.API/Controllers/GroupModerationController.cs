using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.GroupModeration;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Controllers
{
    // Per-group moderation. Creating a report is open to any member; every other
    // endpoint requires Owner/Moderator, enforced inside the service.
    [ApiController]
    [Route("api/Groups/{groupId:guid}")]
    [Authorize]
    public class GroupModerationController : ControllerBase
    {
        private readonly IGroupModerationService _moderationService;

        public GroupModerationController(IGroupModerationService moderationService)
        {
            _moderationService = moderationService;
        }

        private Guid GetUserId() => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        // --- Reports ---

        [HttpPost("reports")]
        public async Task<IActionResult> CreateReport(Guid groupId, [FromBody] CreateGroupReportDto dto)
            => Ok(await _moderationService.CreateReportAsync(groupId, GetUserId(), dto));

        [HttpGet("reports")]
        public async Task<IActionResult> GetPendingReports(Guid groupId)
            => Ok(await _moderationService.GetPendingReportsAsync(groupId, GetUserId()));

        [HttpPost("reports/{reportId:guid}/dismiss")]
        public async Task<IActionResult> DismissReport(Guid groupId, Guid reportId)
        {
            await _moderationService.DismissReportAsync(groupId, reportId, GetUserId());
            return NoContent();
        }

        // --- Warnings ---

        [HttpGet("warnings")]
        public async Task<IActionResult> GetWarnings(Guid groupId)
            => Ok(await _moderationService.GetWarningsAsync(groupId, GetUserId()));

        [HttpPost("warnings")]
        public async Task<IActionResult> Warn(Guid groupId, [FromBody] IssueWarningDto dto)
        {
            await _moderationService.WarnAsync(groupId, GetUserId(), dto);
            return NoContent();
        }

        // --- Bans ---

        [HttpGet("bans")]
        public async Task<IActionResult> GetBans(Guid groupId)
            => Ok(await _moderationService.GetBansAsync(groupId, GetUserId()));

        [HttpPost("bans")]
        public async Task<IActionResult> Ban(Guid groupId, [FromBody] IssueBanDto dto)
        {
            await _moderationService.BanAsync(groupId, GetUserId(), dto);
            return NoContent();
        }

        [HttpDelete("bans/{banId:guid}")]
        public async Task<IActionResult> LiftBan(Guid groupId, Guid banId)
        {
            await _moderationService.LiftBanAsync(groupId, banId, GetUserId());
            return NoContent();
        }
    }
}
