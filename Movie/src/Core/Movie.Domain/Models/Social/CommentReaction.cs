using Movie.Domain.Enums;
using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Social
{
    public class CommentReaction : BaseEntity
    {
        public Guid GroupCommentId { get; set; }
        public GroupComment GroupComment { get; set; } = null!;

        public Guid UserId { get; set; }
        public AppUser User { get; set; } = null!;

        public ReactionType Type { get; set; }
    }
}
