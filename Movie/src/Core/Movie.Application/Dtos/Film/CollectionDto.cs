using System;
using System.Collections.Generic;

namespace Movie.Application.Dtos.Film
{
    /// <summary>A single film within a franchise/collection row, with its 1-based position.</summary>
    public record CollectionFilmDto(
        Guid Id,
        string Title,
        string? PosterUrl,
        int? ReleaseYear,
        int Position
    );

    /// <summary>
    /// A film's franchise/collection: the TMDB collection name plus the ordered list of
    /// its films that exist in REEL's own catalog (release-date order). Films not in our
    /// DB are excluded, so the list only ever contains navigable titles.
    /// </summary>
    public record CollectionDto(
        int CollectionId,
        string Name,
        List<CollectionFilmDto> Films
    );
}
