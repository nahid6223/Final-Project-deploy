using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.API.Common;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Controllers
{
    [ApiController]
    [Route("api/Groups/{groupId:guid}/messages")]
    [Authorize]
    public class GroupMessagesController : ControllerBase
    {
        private readonly IGroupMessageService _messageService;
        private readonly IGroupMemberService _memberService;
        private readonly IFileStorageService _files;

        public GroupMessagesController(
            IGroupMessageService messageService,
            IGroupMemberService memberService,
            IFileStorageService files)
        {
            _messageService = messageService;
            _memberService = memberService;
            _files = files;
        }

        private Guid GetUserId() => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        // Paginated history, newest first (member-only). Sending/deleting go through the hub.
        [HttpGet]
        public async Task<IActionResult> GetHistory(Guid groupId, [FromQuery] int page = 1, [FromQuery] int pageSize = 30)
            => Ok(await _messageService.GetHistoryAsync(groupId, GetUserId(), page, pageSize));

        // Upload an image or video attachment for a group message → returns its public S3 URL.
        // The client then sends the message via the hub with that imageUrl/videoUrl. Members only
        // (same gate as sending); the 50MB cap here covers the video limit.
        [HttpPost("upload")]
        [RequestSizeLimit(55 * 1024 * 1024)]
        [RequestFormLimits(MultipartBodyLengthLimit = 55 * 1024 * 1024)]
        public async Task<IActionResult> UploadAttachment(Guid groupId, IFormFile file)
        {
            var role = await _memberService.GetRoleAsync(groupId, GetUserId());
            if (role is null)
                throw new UnauthorizedAccessException("Yalnız qrup üzvləri fayl yükləyə bilər.");

            var result = await UploadHelper.UploadAsync(_files, file, $"groups/{groupId}", allowVideo: true);
            return Ok(result);
        }
    }
}
