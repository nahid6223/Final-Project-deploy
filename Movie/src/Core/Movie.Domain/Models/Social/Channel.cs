using System;
using System.Collections.Generic;
using Movie.Domain.Enums;
using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;

namespace Movie.Domain.Models.Social
{
    /// <summary>A topic-based announcement board. Goes through Pending → Approved/Rejected.</summary>
    public class Channel : BaseEntity
    {
        public string Name { get; set; } = null!;
        public string? Description { get; set; }

        public Guid CreatedByUserId { get; set; }
        public AppUser CreatedByUser { get; set; } = null!;

        public ChannelStatus Status { get; set; } = ChannelStatus.Pending;
        public bool IsRecommended { get; set; } = false;

        public ICollection<ChannelPost> Posts { get; set; } = new List<ChannelPost>();
        public ICollection<ChannelSubscription> Subscriptions { get; set; } = new List<ChannelSubscription>();
    }
}
