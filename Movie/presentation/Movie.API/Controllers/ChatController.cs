using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.Chat;
using Movie.Application.Services.Internal.Interfaces;
using System.Security.Claims;

namespace Movie.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class ChatController : ControllerBase
    {
        private readonly IChatService _chatService;
        private readonly IChatUsageService _chatUsage;

        public ChatController(IChatService chatService, IChatUsageService chatUsage)
        {
            _chatService = chatService;
            _chatUsage = chatUsage;
        }

        // The REEL AI assistant. Stateless: the client sends the last few messages each turn
        // (newest last). Returns the assistant's reply. IDOR-safe: list actions use the JWT userId.
        [HttpPost("message")]
        public async Task<IActionResult> Message([FromBody] ChatRequestDto request)
        {
            if (request?.Messages is null || request.Messages.Count == 0)
                return BadRequest("At least one message is required.");

            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

            // Daily per-tier rate limit (Standard/Pro capped, Pro Plus unlimited). Enforced server-side
            // from the user's tier — a blocked caller gets a friendly reply, no Gemini call is made.
            var quota = await _chatUsage.TryConsumeAsync(userId);
            if (!quota.Allowed)
                return Ok(new ChatResponseDto(
                    $"You've reached today's limit of {quota.Limit} assistant messages on your plan. " +
                    "Upgrade to Pro Plus for unlimited AI access, or come back tomorrow. 🎬"));

            // Role is read from the (server-validated) JWT — the gate for admin-only tools lives in
            // the service, so the model can never grant itself admin capabilities.
            var isAdmin = User.IsInRole("Admin");
            var reply = await _chatService.SendMessageAsync(userId, isAdmin, request.Messages);
            return Ok(new ChatResponseDto(reply));
        }
    }
}
