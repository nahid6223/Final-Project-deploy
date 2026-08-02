using System;
using System.Collections.Generic;
using Movie.Domain.Enums;
using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;

namespace Movie.Domain.Models.Social
{
    public class Group : BaseEntity
    {
        public string Name { get; set; } = null!;
        public string? Description { get; set; }
        public string? AvatarUrl { get; set; }

        public GroupVisibility Visibility { get; set; } = GroupVisibility.Public;

        public Guid OwnerId { get; set; }
        public AppUser OwnerUser { get; set; } = null!;

        /// <summary>Persistent, reusable invite code (regeneratable by an owner/moderator).</summary>
        public string? InviteCode { get; set; }

        public ICollection<GroupMember> GroupMembers { get; set; } = new List<GroupMember>();
    }
}
