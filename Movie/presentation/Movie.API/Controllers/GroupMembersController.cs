using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.GroupMember;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Controllers
{
    [ApiController]
    [Route("api/Groups/{groupId:guid}/members")]
    public class GroupMembersController : ControllerBase
    {
        private readonly IGroupMemberService _groupMemberService;

        public GroupMembersController(IGroupMemberService groupMemberService)
        {
            _groupMemberService = groupMemberService;
        }

        private Guid GetUserId() => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        // Member list with roles (public — used on the group page).
        [HttpGet]
        public async Task<IActionResult> GetMembers(Guid groupId)
            => Ok(await _groupMemberService.GetMembersAsync(groupId));

        // Leave the group (self).
        [Authorize]
        [HttpDelete("me")]
        public async Task<IActionResult> Leave(Guid groupId)
        {
            await _groupMemberService.LeaveAsync(groupId, GetUserId());
            return NoContent();
        }

        // Promote/demote a Moderator (Owner only).
        [Authorize]
        [HttpPut("{targetUserId:guid}/role")]
        public async Task<IActionResult> ChangeRole(Guid groupId, Guid targetUserId, [FromBody] UpdateGroupMemberRoleDto dto)
        {
            await _groupMemberService.ChangeRoleAsync(groupId, targetUserId, GetUserId(), dto.NewRole);
            return NoContent();
        }

        // Remove a member (Owner or Moderator).
        [Authorize]
        [HttpDelete("{targetUserId:guid}")]
        public async Task<IActionResult> Remove(Guid groupId, Guid targetUserId)
        {
            await _groupMemberService.RemoveMemberAsync(groupId, targetUserId, GetUserId());
            return NoContent();
        }
    }
}
