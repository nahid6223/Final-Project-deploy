using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Series
{
    public record UpdateSeriesDto(
        string? Title,
        string? Description,
        DateTime? ReleaseDate,
        double? ImdbRating,
        string? PosterUrl,
        string? BackdropUrl,
        string? TrailerUrl,
        Guid? CountryId,
        IEnumerable<Guid>? CategoryIds
    );
}
