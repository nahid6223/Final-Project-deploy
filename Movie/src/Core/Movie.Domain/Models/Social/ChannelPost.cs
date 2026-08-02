using System;
using System.Collections.Generic;
using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;

namespace Movie.Domain.Models.Social
{
    public class ChannelPost : BaseEntity
    {
        public Guid ChannelId { get; set; }
        public Channel Channel { get; set; } = null!;

        public Guid AuthorUserId { get; set; }
        public AppUser AuthorUser { get; set; } = null!;

        public string Content { get; set; } = null!;
        public string? ImageUrl { get; set; }

        public ICollection<ChannelReaction> Reactions { get; set; } = new List<ChannelReaction>();
    }
}
