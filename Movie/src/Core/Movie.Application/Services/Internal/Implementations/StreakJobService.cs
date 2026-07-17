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
            var today = DateTime.UtcNow.Date;
            var yesterday = today.AddDays(-1);

            // Streak-i olan, amma bu gün hələ izləməyən istifadəçiləri tap
            var users = _userManager.Users
                .Where(u => u.CurrentStreak > 0 && u.LastWatchDate != null && u.LastWatchDate.Value.Date < today)
                .ToList();

            foreach (var user in users)
            {
                var lastWatchDay = user.LastWatchDate!.Value.Date;

                if (lastWatchDay == yesterday)
                {
                    // Dünən izləməyib, amma freeze varsa qoru
                    if (user.HasStreakFreeze)
                    {
                        user.HasStreakFreeze = false;
                        // CurrentStreak toxunulmur, qorunur
                        // LastWatchDate-i "bugünə" köçürmürük, çünki real izləmə olmayıb,
                        // sadəcə freeze bir günlük bufer verir
                        user.LastWatchDate = yesterday;
                    }
                    else
                    {
                        user.CurrentStreak = 0;
                    }
                }
                else
                {
                    // 2 gündən çox keçib, freeze olsa belə artıq qorumur
                    user.CurrentStreak = 0;
                    user.HasStreakFreeze = false;
                }

                await _userManager.UpdateAsync(user);
            }
        }
    }
}
