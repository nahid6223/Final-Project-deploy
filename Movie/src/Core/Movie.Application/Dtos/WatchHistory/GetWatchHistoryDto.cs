using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.WatchHistory
{
    public record GetWatchHistoryDto(
        Guid Id,
        Guid UserId,
        Guid? FilmId,
        string? FilmTitle,
        Guid? EpisodeId,
        string? EpisodeTitle,
        DateTime WatchedAt,
        int ProgressMinutes,
        bool IsCompleted,
        int WatchCount,
        int PositionSeconds
    );
}
