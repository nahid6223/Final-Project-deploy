using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.Actor;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;

namespace Movie.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ActorsController : ControllerBase
    {
        private readonly IActorService _actorService;

        public ActorsController(IActorService actorService)
        {
            _actorService = actorService;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll(
            [FromQuery] Gender? gender,
            [FromQuery] bool? hasWonOscar,
            [FromQuery] bool? isAlive,
            [FromQuery] string? sortBy,
            [FromQuery] string? search,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20)
        {
            var actors = await _actorService.GetAllAsync(gender, hasWonOscar, isAlive, sortBy, search, page, pageSize);
            return Ok(actors);
        }
        
        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(Guid id)
        {
            var actor = await _actorService.GetByIdAsync(id);
            if (actor == null) return NotFound();
            return Ok(actor);
        }

        [Authorize(Roles = "Admin")]
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateActorDto dto)
        {
            var created = await _actorService.CreateAsync(dto);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
        }

        [Authorize(Roles = "Admin")]
        [HttpPut("{id}")]
        public async Task<IActionResult> Update(Guid id, [FromBody] UpdateActorDto dto)
        {
            await _actorService.UpdateAsync(id, dto);
            return NoContent();
        }

        [Authorize(Roles = "Admin")]
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(Guid id)
        {
            await _actorService.DeleteAsync(id);
            return NoContent();
        }

        // ---- Film Cast ----

        [Authorize(Roles = "Admin")]
        [HttpPost("/api/films/{filmId}/cast")]
        public async Task<IActionResult> AddToFilm(Guid filmId, [FromBody] AddCastDto dto)
        {
            await _actorService.AddCastToFilmAsync(filmId, dto);
            return Ok();
        }

        [Authorize(Roles = "Admin")]
        [HttpDelete("/api/films/{filmId}/cast/{actorId}")]
        public async Task<IActionResult> RemoveFromFilm(Guid filmId, Guid actorId)
        {
            await _actorService.RemoveCastFromFilmAsync(filmId, actorId);
            return NoContent();
        }

        [HttpGet("/api/films/{filmId}/cast")]
        public async Task<IActionResult> GetFilmCast(Guid filmId)
        {
            var cast = await _actorService.GetFilmCastAsync(filmId);
            return Ok(cast);
        }

        // ---- Series Cast ----

        [Authorize(Roles = "Admin")]
        [HttpPost("/api/series/{seriesId}/cast")]
        public async Task<IActionResult> AddToSeries(Guid seriesId, [FromBody] AddCastDto dto)
        {
            await _actorService.AddCastToSeriesAsync(seriesId, dto);
            return Ok();
        }

        [Authorize(Roles = "Admin")]
        [HttpDelete("/api/series/{seriesId}/cast/{actorId}")]
        public async Task<IActionResult> RemoveFromSeries(Guid seriesId, Guid actorId)
        {
            await _actorService.RemoveCastFromSeriesAsync(seriesId, actorId);
            return NoContent();
        }

        [HttpGet("/api/series/{seriesId}/cast")]
        public async Task<IActionResult> GetSeriesCast(Guid seriesId)
        {
            var cast = await _actorService.GetSeriesCastAsync(seriesId);
            return Ok(cast);
        }
    }
}
