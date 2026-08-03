using System;
using System.Collections.Generic;
using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;

namespace Movie.Domain.Models.Social
{
    /// <summary>A post in a channel. Soft-deleted (BaseEntity.IsDeleted) so a
    /// "Deleted by {username}" placeholder can replace it rather than vanishing.</summary>
    public class ChannelPost : BaseEntity
    {
        public Guid ChannelId { get; set; }
        public Channel Channel { get; set; } = null!;

        public Guid AuthorUserId { get; set; }
        public AppUser AuthorUser { get; set; } = null!;

        public string Content { get; set; } = null!;
        public string? ImageUrl { get; set; }

        // Who soft-deleted the post (may differ from the author when an
        // admin/moderator removes it). Null while not deleted.
        public Guid? DeletedByUserId { get; set; }
        public AppUser? DeletedByUser { get; set; }

        public ICollection<ChannelReaction> Reactions { get; set; } = new List<ChannelReaction>();
    }
}
