using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.User
{
    /// <summary>
    /// The signed-in user's daily-watch streak state, for the /streak page. Straight passthrough of the
    /// existing AppUser fields — no new persistence. HasStreakFreeze is a single boolean buffer today
    /// (the frontend renders it as "1 freeze available" / "No freeze available").
    /// </summary>
    public record StreakStatusDto(
        int CurrentStreak,
        int LongestStreak,
        DateTime? LastWatchDate,
        bool HasStreakFreeze
    );
}
