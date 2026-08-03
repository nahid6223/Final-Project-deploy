using System;
using Movie.Domain.Enums;
using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;

namespace Movie.Domain.Models.Social
{
    /// <summary>A user's reaction on a channel post. One row per user+post (unique index);
    /// changing reaction updates <see cref="Type"/> rather than adding a second row.</summary>
    public class ChannelReaction : BaseEntity
    {
        public Guid ChannelPostId { get; set; }
        public ChannelPost ChannelPost { get; set; } = null!;

        public Guid UserId { get; set; }
        public AppUser User { get; set; } = null!;

        public ReactionType Type { get; set; } = ReactionType.Like;
    }
}
