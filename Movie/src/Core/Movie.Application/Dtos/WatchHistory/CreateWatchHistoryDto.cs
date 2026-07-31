using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.WatchHistory
{
    public record CreateWatchHistoryDto(
         Guid? FilmId,
         Guid? EpisodeId,
         int ProgressMinutes,
         bool IsCompleted,
         int WatchCount = 1
     );
}
