using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.Quest;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using System;
using System.Collections.Generic;
using System.Security.Claims;
using System.Threading.Tasks;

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

        // Claim the reward for the next (lowest) reached-but-unclaimed tier of a tiered milestone track,
        // identified by its trigger type (e.g. "FilmsWatched"). Claims exactly one tier per call.
        // IDOR-safe: userId comes from the JWT.
        [Authorize]
        [HttpPost("tiered/{triggerType}/claim")]
        public async Task<IActionResult> ClaimTier(string triggerType)
        {
            if (!Enum.TryParse<QuestTriggerType>(triggerType, ignoreCase: true, out var trigger))
                return BadRequest(new { message = "Unknown quest." });

            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            try
            {
                var result = await _questService.ClaimTierAsync(userId, trigger);
                return Ok(result);
            }
            catch (KeyNotFoundException)
            {
                return NotFound();
            }
            catch (InvalidOperationException ex)
            {
                // Nothing left to claim — a stale button / double click.
                return Conflict(new { message = ex.Message });
            }
        }

        // Claim the reward for a completed-but-unclaimed one-time quest, by its quest id.
        // IDOR-safe: userId comes from the JWT.
        [Authorize]
        [HttpPost("onetime/{questId:guid}/claim")]
        public async Task<IActionResult> ClaimOneTime(Guid questId)
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            try
            {
                var result = await _questService.ClaimOneTimeAsync(userId, questId);
                return Ok(result);
            }
            catch (KeyNotFoundException)
            {
                return NotFound();
            }
            catch (InvalidOperationException ex)
            {
                // Not completed yet, or already claimed (stale button / double click).
                return Conflict(new { message = ex.Message });
            }
        }

        // Lightweight "has anything to claim?" signal for the navbar Tasks dot. IDOR-safe: userId from JWT.
        [Authorize]
        [HttpGet("claimable")]
        public async Task<IActionResult> Claimable()
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var hasClaimable = await _questService.HasClaimableAsync(userId);
            return Ok(new ClaimableStatusDto(hasClaimable));
        }
    }
}
