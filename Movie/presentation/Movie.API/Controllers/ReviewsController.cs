using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.Review;
using Movie.Application.Services.Internal.Interfaces;
using System.Security.Claims;

namespace Movie.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class ReviewsController : ControllerBase
    {
        private readonly IReviewService _reviewService;

        public ReviewsController(IReviewService reviewService)
        {
            _reviewService = reviewService;
        }

        private Guid GetUserId() => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        [HttpPost]
        public async Task<IActionResult> CreateOrUpdate([FromBody] CreateReviewDto dto)
        {
            var result = await _reviewService.CreateOrUpdateAsync(GetUserId(), dto);
            return Ok(result);
        }

        // The signed-in user's own review for a single film/series (or null) — for
        // pre-filling the "Your Review" editor. Only ever returns the caller's review.
        [HttpGet("mine")]
        public async Task<IActionResult> GetMine([FromQuery] Guid? filmId, [FromQuery] Guid? seriesId)
        {
            var result = await _reviewService.GetMineForContentAsync(GetUserId(), filmId, seriesId);
            return Ok(result);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(Guid id)
        {
            await _reviewService.DeleteAsync(id, GetUserId());
            return NoContent();
        }

        [HttpGet("/api/films/{filmId}/reviews")]
        public async Task<IActionResult> GetByFilm(Guid filmId, [FromQuery] int page = 1, [FromQuery] int pageSize = 10)
        {
            var result = await _reviewService.GetByFilmAsync(filmId, page, pageSize);
            return Ok(result);
        }

        [HttpGet("/api/series/{seriesId}/reviews")]
        public async Task<IActionResult> GetBySeries(Guid seriesId, [FromQuery] int page = 1, [FromQuery] int pageSize = 10)
        {
            var result = await _reviewService.GetBySeriesAsync(seriesId, page, pageSize);
            return Ok(result);
        }

        [HttpGet("/api/users/me/reviews")]
        public async Task<IActionResult> GetMyReviews([FromQuery] int page = 1, [FromQuery] int pageSize = 10)
        {
            var result = await _reviewService.GetByUserAsync(GetUserId(), page, pageSize);
            return Ok(result);
        }
    }
}
