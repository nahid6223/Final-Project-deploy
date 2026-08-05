using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Series
{
    public record GetSeriesDto(
        Guid Id,
        string Title,
        string? Description,
        DateTime ReleaseDate,
        double? ImdbRating,
        string? PosterUrl,
        string? BackdropUrl,
        string? TrailerUrl,
        string CountryName,
        IEnumerable<string> CategoryNames,
        int SeasonsCount,
        int EpisodesCount,
        double ReelRating,
        int ReelRatingCount,
        // Ids exposed alongside the display names so admin edit forms can pre-select the
        // Country/Category dropdowns without fragile name matching.
        Guid CountryId,
        IEnumerable<Guid> CategoryIds
    );
}
