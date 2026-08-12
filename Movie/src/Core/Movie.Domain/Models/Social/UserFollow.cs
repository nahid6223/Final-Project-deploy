using System;
using Movie.Domain.Enums;
using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;

namespace Movie.Domain.Models.Social
{
    /// <summary>
    /// A user-to-user follow relationship. <see cref="FollowerId"/> follows
    /// <see cref="FollowingId"/>. CreatedAt (from BaseEntity) records when.
    /// </summary>
    public class UserFollow : BaseEntity
    {
        public Guid FollowerId { get; set; }
        public AppUser Follower { get; set; } = null!;

        public Guid FollowingId { get; set; }
        public AppUser Following { get; set; } = null!;

        /// <summary>
        /// Whether this relationship is a real follow (<see cref="FollowStatus.Accepted"/>)
        /// or an unapproved request to follow a private profile (<see cref="FollowStatus.Pending"/>).
        /// Only Accepted rows grant access to private content and count as followers.
        /// </summary>
        public FollowStatus Status { get; set; } = FollowStatus.Accepted;

        /// <summary>When the target accepted the request (null while pending).</summary>
        public DateTime? RespondedAt { get; set; }
    }
}
