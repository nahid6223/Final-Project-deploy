using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Film
{
    public record GetFilmDto(
        Guid Id,
        string Title,
        string? Description,
        DateTime ReleaseDate,
        int DurationMinutes,
        double? ImdbRating,
        string? PosterUrl,
        string? TrailerUrl,
        string? VideoUrl,
        string? LogoUrl,
        string? BackdropUrl,
        string CountryName,
        IEnumerable<string> CategoryNames,
        double ReelRating,
        int ReelRatingCount
    );
}
