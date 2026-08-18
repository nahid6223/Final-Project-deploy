using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.WatchRoom;
using Movie.Application.Services.Internal.Interfaces;
using System;
using System.Security.Claims;
using System.Threading.Tasks;

namespace Movie.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class WatchRoomsController : ControllerBase
    {
        private readonly IWatchRoomService _watchRoomService;

        public WatchRoomsController(IWatchRoomService watchRoomService)
        {
            _watchRoomService = watchRoomService;
        }

        // Create a room. The owner is taken from the JWT, never the body.
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateWatchRoomDto dto)
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var result = await _watchRoomService.CreateAsync(userId, dto);
            return Ok(result);
        }

        // "Before joining" preview — does not consume a seat.
        [HttpGet("{roomCode}")]
        public async Task<IActionResult> GetByCode(string roomCode)
        {
            var preview = await _watchRoomService.GetByCodeAsync(roomCode);
            return Ok(preview);
        }
    }
}
