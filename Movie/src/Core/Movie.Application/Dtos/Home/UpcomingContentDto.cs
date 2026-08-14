using System;

namespace Movie.Application.Dtos.Home
{
    /// <summary>
    /// A single "Coming Soon" item for the Home page — a Film or Series whose
    /// <c>ReleaseDate</c> is still in the future. <see cref="ContentType"/> is
    /// "Film" or "Series" so the client can badge/route mixed rows.
    /// </summary>
    public record UpcomingContentDto(
        Guid Id,
        string Title,
        string? PosterUrl,
        DateTime ReleaseDate,
        string ContentType
    );
}
