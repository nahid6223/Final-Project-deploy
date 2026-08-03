using System;
using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;

namespace Movie.Domain.Models.Social
{
    /// <summary>A warning issued to a member within a group. A member's warning count
    /// for a group is simply the number of these rows (building toward a 3-strike system).</summary>
    public class GroupWarning : BaseEntity
    {
        public Guid GroupId { get; set; }
        public Group Group { get; set; } = null!;

        public Guid UserId { get; set; }
        public AppUser User { get; set; } = null!;

        public Guid IssuedByUserId { get; set; }
        public AppUser IssuedByUser { get; set; } = null!;

        public string Reason { get; set; } = null!;
    }
}
