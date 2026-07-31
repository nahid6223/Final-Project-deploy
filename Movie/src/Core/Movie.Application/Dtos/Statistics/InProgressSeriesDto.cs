using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Statistics
{
    /// <summary>
    /// A series the user has partially watched (≥1 episode completed, but not all).
    /// "Current" = the most recently watched (completed) episode; "Next" = the first
    /// not-yet-completed episode in season/episode order.
    /// </summary>
    public record InProgressSeriesDto(
        Guid SeriesId,
        string Title,
        string? PosterUrl,
        int? CurrentSeasonNumber,
        int? CurrentEpisodeNumber,
        string? CurrentEpisodeTitle,
        int EpisodesWatched,
        int TotalEpisodes,
        Guid? NextEpisodeId,
        int? NextSeasonNumber,
        int? NextEpisodeNumber,
        string? NextEpisodeTitle
    );
}
