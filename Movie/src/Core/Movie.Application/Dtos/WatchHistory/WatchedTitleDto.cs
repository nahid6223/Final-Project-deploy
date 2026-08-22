using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.WatchHistory
{
    /// <summary>
    /// One title the user completed on a given day (for the /streak calendar's day popover).
    /// Films carry their own title/poster; episodes carry the episode title + parent series
    /// title/poster and season/episode numbers so the client can label them "S1·E2".
    /// </summary>
    public record WatchedTitleDto(
        string Type,            // "film" | "episode"
        Guid ContentId,         // FilmId or EpisodeId
        string Title,
        string? PosterUrl,
        string? SeriesTitle,    // episodes only
        int? SeasonNumber,      // episodes only
        int? EpisodeNumber      // episodes only
    );
}
