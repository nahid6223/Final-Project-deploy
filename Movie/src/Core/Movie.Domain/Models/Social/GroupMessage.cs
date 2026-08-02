using System;
using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;

namespace Movie.Domain.Models.Social
{
    /// <summary>A chat message in a group. Soft-deleted (BaseEntity.IsDeleted) so a
    /// "message deleted" placeholder can replace it rather than vanishing.</summary>
    public class GroupMessage : BaseEntity
    {
        public Guid GroupId { get; set; }
        public Group Group { get; set; } = null!;

        public Guid SenderId { get; set; }
        public AppUser Sender { get; set; } = null!;

        public string? Content { get; set; }     // nullable for file-only messages
        public string? ImageUrl { get; set; }
        public string? VideoUrl { get; set; }

        // Who soft-deleted the message (may differ from the sender when an
        // owner/moderator removes someone else's message). Null while not deleted.
        public Guid? DeletedByUserId { get; set; }
        public AppUser? DeletedByUser { get; set; }
    }
}
