using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Actor
{
    public record GetActorDto(
        Guid Id,
        string FullName,
        string? PhotoUrl,
        string? Bio,
        DateTime? DateOfBirth,
        DateTime? DateOfDeath,
        string? CountryName,
        List<FilmographyItemDto> Filmography
    );

    public record FilmographyItemDto(
        Guid Id,
        string Title,
        string Type,
        string? PosterUrl,
        string? CharacterName,
        DateTime ReleaseDate,
        double? ImdbRating
    );
}