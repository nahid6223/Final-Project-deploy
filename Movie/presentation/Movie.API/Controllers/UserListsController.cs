using System;
using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.UserList;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class UserListsController : ControllerBase
    {
        private readonly IUserListService _listService;

        public UserListsController(IUserListService listService)
        {
            _listService = listService;
        }

        // Never trust a UserId from the client — always derive it from the JWT.
        private Guid GetUserId() => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        [HttpGet("mine")]
        public async Task<IActionResult> Mine()
            => Ok(await _listService.GetMineAsync(GetUserId()));

        // Public-by-link: anyone with the id can view (no auth, no ownership check).
        [HttpGet("{id:guid}")]
        [AllowAnonymous]
        public async Task<IActionResult> Get(Guid id)
        {
            var list = await _listService.GetByIdAsync(id);
            return list is null ? NotFound() : Ok(list);
        }

        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateUserListDto dto)
            => Ok(await _listService.CreateAsync(GetUserId(), dto));

        [HttpPut("{id:guid}")]
        public async Task<IActionResult> Update(Guid id, [FromBody] UpdateUserListDto dto)
        {
            await _listService.UpdateAsync(GetUserId(), id, dto);
            return NoContent();
        }

        [HttpDelete("{id:guid}")]
        public async Task<IActionResult> Delete(Guid id)
        {
            await _listService.DeleteAsync(GetUserId(), id);
            return NoContent();
        }

        [HttpPost("{id:guid}/items")]
        public async Task<IActionResult> AddItem(Guid id, [FromBody] AddListItemDto dto)
            => Ok(await _listService.AddItemAsync(GetUserId(), id, dto));

        [HttpDelete("{id:guid}/items/{itemId:guid}")]
        public async Task<IActionResult> RemoveItem(Guid id, Guid itemId)
        {
            await _listService.RemoveItemAsync(GetUserId(), id, itemId);
            return NoContent();
        }

        [HttpPut("{id:guid}/items/reorder")]
        public async Task<IActionResult> Reorder(Guid id, [FromBody] ReorderListItemsDto dto)
        {
            await _listService.ReorderAsync(GetUserId(), id, dto);
            return NoContent();
        }
    }
}
