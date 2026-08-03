using System;
using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;

namespace Movie.Domain.Models.Social
{
    /// <summary>A time-limited ban of a member from a single group. While active
    /// (not lifted and BannedUntil in the future) the member cannot view or post in the chat.
    /// Design choice: a duration is always required — BannedUntil is non-nullable, so there
    /// are no "permanent" group bans (kept simple; site-wide permanent bans are separate).</summary>
    public class GroupBan : BaseEntity
    {
        public Guid GroupId { get; set; }
        public Group Group { get; set; } = null!;

        public Guid UserId { get; set; }
        public AppUser User { get; set; } = null!;

        public Guid BannedByUserId { get; set; }
        public AppUser BannedByUser { get; set; } = null!;

        public string? Reason { get; set; }

        public DateTime BannedAt { get; set; }
        public DateTime BannedUntil { get; set; }

        // Early lift (before BannedUntil) by an Owner/Moderator.
        public bool LiftedEarly { get; set; }
        public Guid? LiftedByUserId { get; set; }
        public AppUser? LiftedByUser { get; set; }

        // Set once the background job has notified the user that a *naturally expired*
        // ban has lifted, so they're not re-notified on every job run.
        public bool ExpiryNotified { get; set; }
    }
}
