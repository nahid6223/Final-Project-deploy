using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.WatchHistory
{
    /// <summary>
    /// Un-mark a film/episode as watched. Exactly one of FilmId/EpisodeId is set.
    /// Sets IsCompleted=false and resets WatchCount, but keeps the row (and its
    /// PositionSeconds) so playback resume / Continue Watching still work.
    /// IDOR-safe: userId comes from the JWT.
    /// </summary>
    public record UnwatchDto(
        Guid? FilmId,
        Guid? EpisodeId
    );
}
