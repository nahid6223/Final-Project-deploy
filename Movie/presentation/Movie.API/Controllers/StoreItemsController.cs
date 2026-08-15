using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.StoreItem;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class StoreItemsController : ControllerBase
    {
        private readonly IStoreItemService _storeItemService;

        public StoreItemsController(IStoreItemService storeItemService)
        {
            _storeItemService = storeItemService;
        }

        [HttpGet]
        public async Task<IActionResult> GetAvailable()
        {
            var items = await _storeItemService.GetAvailableAsync();
            return Ok(items);
        }

        // Admin-only: full catalogue (inactive + out-of-window items included) for the admin panel.
        [Authorize(Roles = "Admin")]
        [HttpGet("all")]
        public async Task<IActionResult> GetAllForAdmin()
        {
            var items = await _storeItemService.GetAllForAdminAsync();
            return Ok(items);
        }

        // NOTE: {id:guid} — the route is constrained to a GUID so a non-GUID segment (e.g. "all")
        // can never fall through to this action and 400 on model binding. Literal routes like
        // "all" already win over "{id}", but the constraint makes that guarantee explicit and turns
        // any unmatched path into a clean 404 instead of a confusing "value 'x' is not valid" 400.
        [HttpGet("{id:guid}")]
        public async Task<IActionResult> GetById(Guid id)
        {
            var item = await _storeItemService.GetByIdAsync(id);
            if (item == null) return NotFound();
            return Ok(item);
        }
        [Authorize(Roles = "Admin")]
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateStoreItemDto dto)
        {
            var created = await _storeItemService.CreateAsync(dto);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
        }

        [Authorize(Roles = "Admin")]
        [HttpPut("{id:guid}")]
        public async Task<IActionResult> Update(Guid id, [FromBody] UpdateStoreItemDto dto)
        {
            await _storeItemService.UpdateAsync(id, dto);
            return NoContent();
        }

        [Authorize(Roles = "Admin")]
        [HttpDelete("{id:guid}")]
        public async Task<IActionResult> Delete(Guid id)
        {
            await _storeItemService.DeleteAsync(id);
            return NoContent();
        }
    }
}
