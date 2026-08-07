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

        public ChatController(IChatService chatService)
        {
            _chatService = chatService;
        }

        // The REEL AI assistant. Stateless: the client sends the last few messages each turn
        // (newest last). Returns the assistant's reply. IDOR-safe: list actions use the JWT userId.
        [HttpPost("message")]
        public async Task<IActionResult> Message([FromBody] ChatRequestDto request)
        {
            if (request?.Messages is null || request.Messages.Count == 0)
                return BadRequest("At least one message is required.");

            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            // Role is read from the (server-validated) JWT — the gate for admin-only tools lives in
            // the service, so the model can never grant itself admin capabilities.
            var isAdmin = User.IsInRole("Admin");
            var reply = await _chatService.SendMessageAsync(userId, isAdmin, request.Messages);
            return Ok(new ChatResponseDto(reply));
        }
    }
}
