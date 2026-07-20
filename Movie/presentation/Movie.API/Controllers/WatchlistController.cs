using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Services.Internal.Interfaces;
using System.Security.Claims;

namespace Movie.API.Controllers
{
    [ApiController]
    [Route("api/users/me")]
    [Authorize]
    public class WatchlistController : ControllerBase
    {
        private readonly IWatchlistService _watchlistService;

        public WatchlistController(IWatchlistService watchlistService)
        {
            _watchlistService = watchlistService;
        }

        private Guid GetUserId() => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        [HttpGet("film-watchlist")]
        public async Task<IActionResult> GetFilmWatchlist()
        {
            var result = await _watchlistService.GetFilmWatchlistAsync(GetUserId());
            return Ok(result);
        }

        [HttpPost("film-watchlist/{filmId}")]
        public async Task<IActionResult> AddFilm(Guid filmId)
        {
            await _watchlistService.AddFilmAsync(GetUserId(), filmId);
            return Ok();
        }

        [HttpDelete("film-watchlist/{filmId}")]
        public async Task<IActionResult> RemoveFilm(Guid filmId)
        {
            await _watchlistService.RemoveFilmAsync(GetUserId(), filmId);
            return NoContent();
        }

        [HttpGet("series-watchlist")]
        public async Task<IActionResult> GetSeriesWatchlist()
        {
            var result = await _watchlistService.GetSeriesWatchlistAsync(GetUserId());
            return Ok(result);
        }

        [HttpPost("series-watchlist/{seriesId}")]
        public async Task<IActionResult> AddSeries(Guid seriesId)
        {
            await _watchlistService.AddSeriesAsync(GetUserId(), seriesId);
            return Ok();
        }

        [HttpDelete("series-watchlist/{seriesId}")]
        public async Task<IActionResult> RemoveSeries(Guid seriesId)
        {
            await _watchlistService.RemoveSeriesAsync(GetUserId(), seriesId);
            return NoContent();
        }
    }
}
