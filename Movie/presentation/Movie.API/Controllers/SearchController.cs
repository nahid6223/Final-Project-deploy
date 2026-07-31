using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class SearchController : ControllerBase
    {
        private readonly ISearchService _searchService;

        public SearchController(ISearchService searchService)
        {
            _searchService = searchService;
        }

        // Per-category paginated search. Each category is queried independently:
        // GET /api/Search?query=..&type=Film|Series|Actor|User|Group&page=1&pageSize=20
        [HttpGet]
        public async Task<IActionResult> Search(
            [FromQuery] string? query,
            [FromQuery] string? type,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20)
        {
            if (string.IsNullOrWhiteSpace(type))
                return BadRequest("A 'type' is required: Film, Series, Actor, User, or Group.");

            var q = query ?? string.Empty;

            return (type.Trim().ToLowerInvariant()) switch
            {
                "film" => Ok(await _searchService.SearchFilmsAsync(q, page, pageSize)),
                "series" => Ok(await _searchService.SearchSeriesAsync(q, page, pageSize)),
                "actor" => Ok(await _searchService.SearchActorsAsync(q, page, pageSize)),
                "user" => Ok(await _searchService.SearchUsersAsync(q, page, pageSize)),
                "group" => Ok(await _searchService.SearchGroupsAsync(q, page, pageSize)),
                _ => BadRequest($"Unknown type '{type}'. Use Film, Series, Actor, User, or Group."),
            };
        }

        // Lightweight combined result (a few items per category) for the navbar dropdown.
        // GET /api/Search/quick?query=..
        [HttpGet("quick")]
        public async Task<IActionResult> Quick([FromQuery] string? query)
        {
            var result = await _searchService.QuickSearchAsync(query ?? string.Empty);
            return Ok(result);
        }
    }
}
