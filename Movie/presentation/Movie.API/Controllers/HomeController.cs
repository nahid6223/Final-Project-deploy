using Microsoft.AspNetCore.Mvc;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class HomeController : ControllerBase
    {
        private readonly IHomeService _homeService;

        public HomeController(IHomeService homeService)
        {
            _homeService = homeService;
        }

        // "Coming Soon" shelf: upcoming Films + Series (release date in the future),
        // merged and date-sorted, top 10. Public — no auth required.
        [HttpGet("upcoming")]
        public async Task<IActionResult> GetUpcoming()
        {
            var upcoming = await _homeService.GetUpcomingAsync(10);
            return Ok(upcoming);
        }
    }
}
