using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;
using System;

namespace Movie.Domain.Models.Gamification
{
    /// <summary>
    /// One row per (user, quest) the user has completed. For a Tiered quest each completed tier is
    /// its own row (the tier quest it points at). For a Repeatable quest one row per <see cref="CycleKey"/>
    /// (e.g. week) so each cycle is a distinct completion. Rows are auto-credited on creation unless
    /// they were created by the no-backfill baseline pass (<see cref="Credited"/> = false).
    /// </summary>
    public class UserQuestProgress : BaseEntity
    {
        public Guid UserId { get; set; }
        public AppUser? User { get; set; }

        public Guid QuestId { get; set; }
        public Quest Quest { get; set; } = null!;

        public DateTime CompletedAt { get; set; }

        /// <summary>For a Tiered quest, the threshold this row represents; 0 for one-time/repeatable.</summary>
        public int CurrentTier { get; set; }

        /// <summary>Repeatable-quest cycle identifier (e.g. week-start "yyyy-MM-dd"); null otherwise.</summary>
        public string? CycleKey { get; set; }

        /// <summary>
        /// True when tokens were actually awarded for this row. The no-backfill baseline creates
        /// completed rows with Credited = false so pre-existing progress is never retroactively paid.
        /// </summary>
        public bool Credited { get; set; }
    }
}
