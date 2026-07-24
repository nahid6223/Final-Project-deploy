using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Film
{
    public record UpdateFilmDto(
        string? Title,
        string? Description,
        DateTime? ReleaseDate,
        int? DurationMinutes,
        double? ImdbRating,
        string? PosterUrl,
        string? TrailerUrl,
        string? VideoUrl,
        Guid? CountryId,
        IEnumerable<Guid>? CategoryIds
    );
}
