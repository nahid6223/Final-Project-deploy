using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.UserInventory;
using Movie.Application.Services.Internal.Interfaces;
using System.Security.Claims;

namespace Movie.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class UserInventoriesController : ControllerBase
    {
        private readonly IUserInventoryService _userInventoryService;

        public UserInventoriesController(IUserInventoryService userInventoryService)
        {
            _userInventoryService = userInventoryService;
        }

        private Guid GetUserId() =>
            Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        [HttpGet("user/{userId}")]
        public async Task<IActionResult> GetUserInventory(Guid userId)
        {
            var inventory = await _userInventoryService.GetUserInventoryAsync(userId);
            return Ok(inventory);
        }

        [HttpPost("purchase")]
        public async Task<IActionResult> Purchase([FromBody] PurchaseItemDto dto)
        {
            var result = await _userInventoryService.PurchaseAsync(GetUserId(), dto);
            return Ok(result);
        }

        [HttpPost("equip")]
        public async Task<IActionResult> Equip([FromBody] EquipItemDto dto)
        {
            await _userInventoryService.EquipAsync(GetUserId(), dto);
            return Ok();
        }
    }

}
