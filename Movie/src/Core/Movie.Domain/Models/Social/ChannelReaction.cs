using System;
using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;

namespace Movie.Domain.Models.Social
{
    /// <summary>A single "like" on a channel post (presence == liked; one per user+post).</summary>
    public class ChannelReaction : BaseEntity
    {
        public Guid ChannelPostId { get; set; }
        public ChannelPost ChannelPost { get; set; } = null!;

        public Guid UserId { get; set; }
        public AppUser User { get; set; } = null!;
    }
}
