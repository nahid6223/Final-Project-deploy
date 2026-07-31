using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Content
{
    public class WatchHistory : BaseEntity
    {
        public Guid UserId { get; set; }
        public AppUser User { get; set; }

        public Guid? FilmId { get; set; }
        public Film? Film { get; set; }

        public Guid? EpisodeId { get; set; }
        public Episode? Episode { get; set; }

        public DateTime WatchedAt { get; set; }
        public int ProgressMinutes { get; set; }
        public bool IsCompleted { get; set; }
        public int WatchCount { get; set; } = 1;

        // Silent playback position (seconds) — tracked while playing, independent of
        // the manual "Watched"/IsCompleted system. Drives Home "Continue Watching".
        public int PositionSeconds { get; set; } = 0;
    }
}
