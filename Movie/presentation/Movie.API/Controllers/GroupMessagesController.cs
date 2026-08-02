using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Controllers
{
    [ApiController]
    [Route("api/Groups/{groupId:guid}/messages")]
    [Authorize]
    public class GroupMessagesController : ControllerBase
    {
        private readonly IGroupMessageService _messageService;

        public GroupMessagesController(IGroupMessageService messageService)
        {
            _messageService = messageService;
        }

        private Guid GetUserId() => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        // Paginated history, newest first (member-only). Sending/deleting go through the hub.
        [HttpGet]
        public async Task<IActionResult> GetHistory(Guid groupId, [FromQuery] int page = 1, [FromQuery] int pageSize = 30)
            => Ok(await _messageService.GetHistoryAsync(groupId, GetUserId(), page, pageSize));
    }
}
