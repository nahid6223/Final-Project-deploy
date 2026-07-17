using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.WatchHistory
{
    public record WatchSummaryDto(
       int TotalFilmsWatched,
       int TotalEpisodesWatched,
       int TotalSeriesWatched,
       int TotalWatchedMinutes
   );
}
