using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.WatchHistory
{
    /// <summary>
    /// Silent playback-position save. Exactly one of FilmId/EpisodeId is set.
    /// Never touches IsCompleted or WatchCount. IDOR-safe: userId comes from the JWT.
    /// </summary>
    public record SaveProgressDto(
        Guid? FilmId,
        Guid? EpisodeId,
        int PositionSeconds
    );
}
