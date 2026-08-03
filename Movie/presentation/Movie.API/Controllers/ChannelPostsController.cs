using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.Channel;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class ChannelPostsController : ControllerBase
    {
        private readonly IChannelService _channelService;

        public ChannelPostsController(IChannelService channelService)
        {
            _channelService = channelService;
        }

        private Guid GetUserId() => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        // Soft-delete a post. Allowed for the author, or any Admin/Moderator
        // (moderation). Authorization is enforced server-side in the service.
        [HttpDelete("{id:guid}")]
        public async Task<IActionResult> Delete(Guid id)
        {
            await _channelService.DeletePostAsync(id, GetUserId());
            return NoContent();
        }

        // Set/replace the caller's reaction on a channel post (any authenticated user).
        [HttpPost("{id:guid}/react")]
        public async Task<IActionResult> React(Guid id, [FromBody] ReactToPostDto dto)
        {
            await _channelService.ReactAsync(id, GetUserId(), dto.Type);
            return NoContent();
        }

        [HttpDelete("{id:guid}/react")]
        public async Task<IActionResult> Unreact(Guid id)
        {
            await _channelService.UnreactAsync(id, GetUserId());
            return NoContent();
        }
    }
}
