using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.Series;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class SeriesController : ControllerBase
    {
        private readonly ISeriesService _seriesService;

        public SeriesController(ISeriesService seriesService)
        {
            _seriesService = seriesService;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll(
            [FromQuery] Guid? categoryId,
            [FromQuery] string? sortBy,
            [FromQuery] Guid? countryId,
            [FromQuery] double? minRating,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 25,
            [FromQuery] Guid? userId = null,
            [FromQuery] bool hideWatched = false,
            [FromQuery] string? search = null)
        {
            var series = await _seriesService.GetAllAsync(categoryId, sortBy, countryId, minRating, page, pageSize, userId, hideWatched, search);
            return Ok(series);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(Guid id)
        {
            var series = await _seriesService.GetByIdAsync(id);
            if (series == null) return NotFound();
            return Ok(series);
        }

        [Authorize(Roles = "Admin")]
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateSeriesDto dto)
        {
            var created = await _seriesService.CreateAsync(dto);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
        }

        [Authorize(Roles = "Admin")]
        [HttpPut("{id}")]
        public async Task<IActionResult> Update(Guid id, [FromBody] UpdateSeriesDto dto)
        {
            await _seriesService.UpdateAsync(id, dto);
            return NoContent();
        }

        [Authorize(Roles = "Admin")]
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(Guid id)
        {
            await _seriesService.DeleteAsync(id);
            return NoContent();
        }

        [HttpGet("{seriesId}/similar")]
        public async Task<IActionResult> GetSimilar(Guid seriesId)
        {
            var result = await _seriesService.GetSimilarAsync(seriesId);
            return Ok(result);
        }
    }
}
