using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.GroupMember;
using Movie.Application.Services.Internal.Interfaces;
using System.Security.Claims;

namespace Movie.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class GroupMembersController : ControllerBase
    {
        private readonly IGroupMemberService _groupMemberService;

        public GroupMembersController(IGroupMemberService groupMemberService)
        {
            _groupMemberService = groupMemberService;
        }

        private Guid GetUserId() =>
            Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        [HttpGet]
        public async Task<IActionResult> GetMembers(Guid groupId)
        {
            var result = await _groupMemberService.GetMembersAsync(groupId);
            return Ok(result);
        }

        [HttpPost("join")]
        public async Task<IActionResult> Join(Guid groupId)
        {
            await _groupMemberService.JoinAsync(groupId, GetUserId());
            return Ok();
        }

        [HttpDelete("leave")]
        public async Task<IActionResult> Leave(Guid groupId)
        {
            await _groupMemberService.LeaveAsync(groupId, GetUserId());
            return NoContent();
        }

        [HttpPut("{targetUserId}/role")]
        public async Task<IActionResult> ChangeRole(Guid groupId, Guid targetUserId, [FromBody] UpdateGroupMemberRoleDto dto)
        {
            await _groupMemberService.ChangeRoleAsync(groupId, targetUserId, GetUserId(), dto.NewRole);
            return Ok();
        }
    }
}
