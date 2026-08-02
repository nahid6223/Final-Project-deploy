using System;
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
    }
}
