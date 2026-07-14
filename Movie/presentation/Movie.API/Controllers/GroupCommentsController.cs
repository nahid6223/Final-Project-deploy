using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.GroupComment;
using Movie.Application.Services.Internal.Interfaces;
using System.Security.Claims;

namespace Movie.API.Controllers
{
    [ApiController]
    [Route("api/posts/{postId}/comments")]
    [Authorize]
    public class GroupCommentsController : ControllerBase
    {
        private readonly IGroupCommentService _commentService;

        public GroupCommentsController(IGroupCommentService commentService)
        {
            _commentService = commentService;
        }

        private Guid GetUserId() =>
            Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        [HttpGet]
        public async Task<IActionResult> GetByPost(Guid postId)
        {
            var result = await _commentService.GetByPostAsync(postId);
            return Ok(result);
        }

        [HttpPost]
        public async Task<IActionResult> Create(Guid postId, [FromBody] CreateGroupCommentDto dto)
        {
            var result = await _commentService.CreateAsync(postId, GetUserId(), dto);
            return Ok(result);
        }

        [HttpDelete("{commentId}")]
        public async Task<IActionResult> Delete(Guid postId, Guid commentId)
        {
            await _commentService.DeleteAsync(commentId, GetUserId());
            return NoContent();
        }
    }
}
