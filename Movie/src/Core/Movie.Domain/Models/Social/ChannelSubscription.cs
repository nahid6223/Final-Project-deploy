using System;
using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;

namespace Movie.Domain.Models.Social
{
    /// <summary>A user's subscription to a channel (join table; one per user+channel).</summary>
    public class ChannelSubscription : BaseEntity
    {
        public Guid ChannelId { get; set; }
        public Channel Channel { get; set; } = null!;

        public Guid UserId { get; set; }
        public AppUser User { get; set; } = null!;
    }
}
