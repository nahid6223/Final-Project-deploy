using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Enums
{

    public enum NotificationType
    {
        StreakReminder = 0,
        StreakLost = 1,
        GroupPost = 2,
        GroupComment = 3,
        DuelResult = 4,
        WeeklyMovieResult = 5,
        CountryUnlocked = 6,
        System = 7,
        FollowRequest = 8,
        FollowAccepted = 9
    }
}
