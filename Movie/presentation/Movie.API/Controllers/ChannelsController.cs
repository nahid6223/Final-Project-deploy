using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.API.Common;
using Movie.Application.Dtos.Channel;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ChannelsController : ControllerBase
    {
        private readonly IChannelService _channelService;
        private readonly IFileStorageService _files;

        public ChannelsController(IChannelService channelService, IFileStorageService files)
        {
            _channelService = channelService;
            _files = files;
        }

        private Guid GetUserId() => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        private Guid? GetOptionalUserId() =>
            Guid.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var id) ? id : (Guid?)null;

        // Public — approved channels (recommended first). Optional case-insensitive name search.
        [HttpGet]
        public async Task<IActionResult> GetApproved([FromQuery] string? search = null)
            => Ok(await _channelService.GetApprovedAsync(GetOptionalUserId(), search));

        // Admin — pending proposals awaiting review.
        [Authorize(Roles = "Admin")]
        [HttpGet("pending")]
        public async Task<IActionResult> GetPending()
            => Ok(await _channelService.GetPendingAsync(GetOptionalUserId()));

        // Public — a single approved channel (feed header).
        [HttpGet("{id:guid}")]
        public async Task<IActionResult> GetById(Guid id)
        {
            var channel = await _channelService.GetByIdAsync(id, GetOptionalUserId());
            if (channel == null) return NotFound();
            return Ok(channel);
        }

        // Admin/Moderator — propose a new channel (created Pending).
        [Authorize(Roles = "Admin,Moderator")]
        [HttpPost]
        public async Task<IActionResult> Propose([FromBody] CreateChannelDto dto)
            => Ok(await _channelService.ProposeAsync(GetUserId(), dto));

        [Authorize(Roles = "Admin")]
        [HttpPost("{id:guid}/approve")]
        public async Task<IActionResult> Approve(Guid id)
        {
            await _channelService.ApproveAsync(id);
            return NoContent();
        }

        [Authorize(Roles = "Admin")]
        [HttpPost("{id:guid}/reject")]
        public async Task<IActionResult> Reject(Guid id)
        {
            await _channelService.RejectAsync(id);
            return NoContent();
        }

        // Admin — toggle recommended.
        [Authorize(Roles = "Admin")]
        [HttpPut("{id:guid}/recommend")]
        public async Task<IActionResult> Recommend(Guid id)
        {
            await _channelService.SetRecommendedAsync(id);
            return NoContent();
        }

        [Authorize]
        [HttpPost("{id:guid}/subscribe")]
        public async Task<IActionResult> Subscribe(Guid id)
        {
            await _channelService.SubscribeAsync(id, GetUserId());
            return NoContent();
        }

        [Authorize]
        [HttpDelete("{id:guid}/subscribe")]
        public async Task<IActionResult> Unsubscribe(Guid id)
        {
            await _channelService.UnsubscribeAsync(id, GetUserId());
            return NoContent();
        }

        // Public — paginated post feed.
        [HttpGet("{id:guid}/posts")]
        public async Task<IActionResult> GetPosts(Guid id, [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
            => Ok(await _channelService.GetPostsAsync(id, GetOptionalUserId(), page, pageSize));

        // Admin/Moderator — post to an approved channel.
        [Authorize(Roles = "Admin,Moderator")]
        [HttpPost("{id:guid}/posts")]
        public async Task<IActionResult> CreatePost(Guid id, [FromBody] CreateChannelPostDto dto)
            => Ok(await _channelService.CreatePostAsync(id, GetUserId(), dto));

        // Admin/Moderator — upload an image for a channel post → returns its public S3 URL.
        // The client then creates the post with that imageUrl. Image-only (≤5MB); same role gate
        // as posting.
        [Authorize(Roles = "Admin,Moderator")]
        [HttpPost("{id:guid}/posts/upload")]
        [RequestSizeLimit(6 * 1024 * 1024)]
        public async Task<IActionResult> UploadPostImage(Guid id, IFormFile file)
        {
            var result = await UploadHelper.UploadAsync(_files, file, $"channels/{id}", allowVideo: false);
            return Ok(result);
        }
    }
}
