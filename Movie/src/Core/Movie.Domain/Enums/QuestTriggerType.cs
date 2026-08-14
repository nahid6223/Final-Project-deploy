namespace Movie.Domain.Enums
{
    /// <summary>
    /// The achievement each quest measures. The quest-evaluation service maps every value to a
    /// "currently satisfied?" check against existing tracking data (WatchHistory, follows, etc.),
    /// so no new event plumbing is required — hooks just re-evaluate the relevant trigger.
    /// </summary>
    public enum QuestTriggerType
    {
        // One-time
        FirstLogin = 0,
        FirstGroup = 1,
        FirstReview = 2,
        FirstWatchlist = 3,
        FirstList = 4,
        CompleteProfile = 5,
        FirstComment = 6,
        BecamePro = 7,       // subscribed to Pro (or higher — Pro Plus subsumes Pro)
        BecameProPlus = 8,   // subscribed to Pro Plus

        // Tiered (metric compared against Quest.TierThreshold)
        CountriesUnlocked = 100,
        FollowersGained = 101,
        FilmsWatched = 102,
        SeriesCompleted = 103,

        // Repeatable
        WeeklyWinnerWatch = 200
    }
}
