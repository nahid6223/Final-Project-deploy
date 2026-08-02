using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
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

        // Toggle a "like" on a channel post (any authenticated user).
        [HttpPost("{id:guid}/react")]
        public async Task<IActionResult> React(Guid id)
        {
            await _channelService.ReactAsync(id, GetUserId());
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
