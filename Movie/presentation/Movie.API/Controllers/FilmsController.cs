using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.Film;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class FilmsController : ControllerBase
    {
        private readonly IFilmService _filmService;

        public FilmsController(IFilmService filmService)
        {
            _filmService = filmService;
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
            var films = await _filmService.GetAllAsync(categoryId, sortBy, countryId, minRating, page, pageSize, userId, hideWatched, search);
            return Ok(films);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(Guid id)
        {
            var film = await _filmService.GetByIdAsync(id);
            if (film == null) return NotFound();
            return Ok(film);
        }

        [Authorize(Roles = "Admin")]
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateFilmDto dto)
        {
            var created = await _filmService.CreateAsync(dto);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
        }

        [Authorize(Roles = "Admin")]
        [HttpPut("{id}")]
        public async Task<IActionResult> Update(Guid id, [FromBody] UpdateFilmDto dto)
        {
            await _filmService.UpdateAsync(id, dto);
            return NoContent();
        }

        [Authorize(Roles = "Admin")]
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(Guid id)
        {
            await _filmService.DeleteAsync(id);
            return NoContent();
        }

        [HttpGet("{filmId}/similar")]
        public async Task<IActionResult> GetSimilar(Guid filmId)
        {
            var result = await _filmService.GetSimilarAsync(filmId);
            return Ok(result);
        }

        // Franchise/collection this film belongs to (name + ordered films present in our
        // catalog). 204 when the film is standalone or has <2 catalog entries, so the
        // client can simply skip rendering the section.
        [HttpGet("{filmId}/collection")]
        public async Task<IActionResult> GetCollection(Guid filmId)
        {
            var result = await _filmService.GetCollectionAsync(filmId);
            if (result == null) return NoContent();
            return Ok(result);
        }
    }
}
