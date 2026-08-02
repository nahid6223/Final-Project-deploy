using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.Group;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class GroupsController : ControllerBase
    {
        private readonly IGroupService _groupService;

        public GroupsController(IGroupService groupService)
        {
            _groupService = groupService;
        }

        private Guid GetUserId() => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        private Guid? GetOptionalUserId() =>
            Guid.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var id) ? id : (Guid?)null;

        // Public — browse/search public groups.
        [HttpGet]
        public async Task<IActionResult> GetPublic([FromQuery] string? search, [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
            => Ok(await _groupService.GetPublicAsync(GetOptionalUserId(), search, page, pageSize));

        // Public groups are visible to anyone; private only to members (else 404).
        [HttpGet("{id:guid}")]
        public async Task<IActionResult> GetById(Guid id)
            => Ok(await _groupService.GetByIdAsync(id, GetOptionalUserId()));

        [Authorize]
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateGroupDto dto)
            => Ok(await _groupService.CreateAsync(GetUserId(), dto));

        [Authorize]
        [HttpPut("{id:guid}")]
        public async Task<IActionResult> Update(Guid id, [FromBody] UpdateGroupDto dto)
            => Ok(await _groupService.UpdateAsync(id, GetUserId(), dto));

        [Authorize]
        [HttpDelete("{id:guid}")]
        public async Task<IActionResult> Delete(Guid id)
        {
            await _groupService.DeleteAsync(id, GetUserId());
            return NoContent();
        }

        // Direct join for public groups.
        [Authorize]
        [HttpPost("{id:guid}/join")]
        public async Task<IActionResult> Join(Guid id)
        {
            await _groupService.JoinPublicAsync(id, GetUserId());
            return NoContent();
        }

        // Join via invite code (works for private + public). Returns the joined group.
        [Authorize]
        [HttpPost("invite/{code}")]
        public async Task<IActionResult> JoinByInvite(string code)
            => Ok(await _groupService.JoinByInviteAsync(code, GetUserId()));

        // Current invite code (Owner/Moderator).
        [Authorize]
        [HttpGet("{id:guid}/invite")]
        public async Task<IActionResult> GetInvite(Guid id)
            => Ok(await _groupService.GetInviteAsync(id, GetUserId()));

        // Regenerate the invite code (Owner/Moderator) — invalidates the old link.
        [Authorize]
        [HttpPost("{id:guid}/invite/regenerate")]
        public async Task<IActionResult> RegenerateInvite(Guid id)
            => Ok(await _groupService.RegenerateInviteAsync(id, GetUserId()));
    }
}
