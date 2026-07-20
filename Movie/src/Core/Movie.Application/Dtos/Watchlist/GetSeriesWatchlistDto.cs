using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Watchlist
{
    public record GetSeriesWatchlistDto(
        Guid SeriesId,
        string Title,
        string? PosterUrl,
        double? ImdbRating,
        DateTime AddedAt
    );
}
