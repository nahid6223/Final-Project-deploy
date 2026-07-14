using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Social
{
    public class GroupComment : BaseEntity
    {
        public string Content { get; set; }

        public Guid GroupPostId { get; set; }
        public GroupPost GroupPost { get; set; }

        public Guid UserId { get; set; }
        public AppUser User { get; set; }

        public ICollection<CommentReaction> Reactions { get; set; } = new List<CommentReaction>();
    }
}
