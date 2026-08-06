using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Services.Internal.Interfaces;
using System.Security.Claims;

namespace Movie.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class QuestsController : ControllerBase
    {
        private readonly IQuestService _questService;

        public QuestsController(IQuestService questService)
        {
            _questService = questService;
        }

        // The signed-in user's quest board (one-time / tiered / weekly) for the Tasks page.
        // IDOR-safe: userId comes from the JWT.
        [Authorize]
        [HttpGet("me")]
        public async Task<IActionResult> GetMine()
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var result = await _questService.GetMyQuestsAsync(userId);
            return Ok(result);
        }
    }
}
