using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.GroupPost;
using Movie.Application.Services.Internal.Interfaces;
using System.Security.Claims;

namespace Movie.API.Controllers
{
    [ApiController]
    [Route("api/groups/{groupId}/posts")]
    [Authorize]
    public class GroupPostsController : ControllerBase
    {
        private readonly IGroupPostService _postService;

        public GroupPostsController(IGroupPostService postService)
        {
            _postService = postService;
        }

        private Guid GetUserId() =>
            Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        [HttpGet]
        public async Task<IActionResult> GetByGroup(Guid groupId)
        {
            var result = await _postService.GetByGroupAsync(groupId);
            return Ok(result);
        }

        [HttpGet("{postId}")]
        public async Task<IActionResult> GetById(Guid groupId, Guid postId)
        {
            var result = await _postService.GetByIdAsync(postId);
            return Ok(result);
        }

        [HttpPost]
        public async Task<IActionResult> Create(Guid groupId, [FromBody] CreateGroupPostDto dto)
        {
            var result = await _postService.CreateAsync(groupId, GetUserId(), dto);
            return Ok(result);
        }

        [HttpPut("{postId}")]
        public async Task<IActionResult> Update(Guid groupId, Guid postId, [FromBody] UpdateGroupPostDto dto)
        {
            var result = await _postService.UpdateAsync(postId, GetUserId(), dto);
            return Ok(result);
        }

        [HttpDelete("{postId}")]
        public async Task<IActionResult> Delete(Guid groupId, Guid postId)
        {
            await _postService.DeleteAsync(postId, GetUserId());
            return NoContent();
        }
    }
}
