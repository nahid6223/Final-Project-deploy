using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.Reaction;
using Movie.Application.Services.Internal.Interfaces;
using System.Security.Claims;

namespace Movie.API.Controllers
{
    [ApiController]
    [Route("api")]
    [Authorize]
    public class ReactionsController : ControllerBase
    {
        private readonly IReactionService _reactionService;

        public ReactionsController(IReactionService reactionService)
        {
            _reactionService = reactionService;
        }

        private Guid GetUserId() =>
            Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        // ---- Post reaksiyaları ----

        [HttpGet("posts/{postId}/reactions")]
        public async Task<IActionResult> GetPostReactions(Guid postId)
        {
            var result = await _reactionService.GetPostReactionsAsync(postId, GetUserId());
            return Ok(result);
        }

        [HttpPost("posts/{postId}/reactions")]
        public async Task<IActionResult> ReactToPost(Guid postId, [FromBody] AddReactionDto dto)
        {
            var result = await _reactionService.ReactToPostAsync(postId, GetUserId(), dto);
            return Ok(result);
        }

        [HttpDelete("posts/{postId}/reactions")]
        public async Task<IActionResult> RemovePostReaction(Guid postId)
        {
            await _reactionService.RemovePostReactionAsync(postId, GetUserId());
            return NoContent();
        }

        // ---- Comment reaksiyaları ----

        [HttpGet("comments/{commentId}/reactions")]
        public async Task<IActionResult> GetCommentReactions(Guid commentId)
        {
            var result = await _reactionService.GetCommentReactionsAsync(commentId, GetUserId());
            return Ok(result);
        }

        [HttpPost("comments/{commentId}/reactions")]
        public async Task<IActionResult> ReactToComment(Guid commentId, [FromBody] AddReactionDto dto)
        {
            var result = await _reactionService.ReactToCommentAsync(commentId, GetUserId(), dto);
            return Ok(result);
        }

        [HttpDelete("comments/{commentId}/reactions")]
        public async Task<IActionResult> RemoveCommentReaction(Guid commentId)
        {
            await _reactionService.RemoveCommentReactionAsync(commentId, GetUserId());
            return NoContent();
        }
    }
}
