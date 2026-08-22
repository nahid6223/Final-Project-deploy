using Microsoft.AspNetCore.Identity;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class StreakJobService : IStreakJobService
    {
        private readonly UserManager<AppUser> _userManager;

        public StreakJobService(UserManager<AppUser> userManager)
        {
            _userManager = userManager;
        }

        public async Task CheckStreaksAsync()
        {
            // UTC-midnight day boundaries — the SAME convention the increment side
            // (WatchHistoryService.RegisterStreakActivityAsync) uses when it writes LastWatchDate, so the
            // two never disagree on what "today"/"yesterday" mean.
            var today = DateTime.UtcNow.Date;
            var yesterday = today.AddDays(-1);
            var twoDaysAgo = today.AddDays(-2);

            // A streak only LAPSES once the user has missed an ENTIRE day — i.e. the last watch is
            // strictly BEFORE yesterday. A last watch of exactly `yesterday` is still ALIVE: the user has
            // all of "today" to extend it, so this job must NOT touch them.
            //
            // (This was the bug: the old guard was `LastWatchDate < today` + reset on `== yesterday`.
            // The Hangfire job runs at 00:00 UTC — the instant the UTC day rolls over — so it zeroed a
            // still-valid "yesterday" streak *before* that day's watch could extend it, then the watch
            // re-created a streak of 1. A daily watcher was therefore capped at CurrentStreak = 1.
            // Widening the grace to a full day makes the job's run time irrelevant to correctness.)
            var users = _userManager.Users
                .Where(u => u.CurrentStreak > 0 && u.LastWatchDate != null && u.LastWatchDate.Value.Date < yesterday)
                .ToList();

            foreach (var user in users)
            {
                var lastWatchDay = user.LastWatchDate!.Value.Date;

                // Missed exactly ONE day (yesterday) and holds a freeze → spend it and roll the grace
                // forward to yesterday, so today's watch continues the streak instead of restarting it.
                if (lastWatchDay == twoDaysAgo && user.HasStreakFreeze)
                {
                    user.HasStreakFreeze = false;
                    user.LastWatchDate = yesterday;
                }
                else
                {
                    // Missed 2+ days (or no freeze to spend) → the streak is broken.
                    user.CurrentStreak = 0;
                    user.HasStreakFreeze = false;
                }

                await _userManager.UpdateAsync(user);
            }
        }
    }
}
