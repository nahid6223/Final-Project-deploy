using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.User
{
    public record UpdateNotificationPreferencesDto(
        bool? NotifyStreakReminder,
        bool? NotifyStreakLost,
        bool? NotifyGroupPost,
        bool? NotifyGroupComment,
        bool? NotifyDuelResult,
        bool? NotifyWeeklyMovieResult,
        bool? NotifyCountryUnlocked
    );
}
