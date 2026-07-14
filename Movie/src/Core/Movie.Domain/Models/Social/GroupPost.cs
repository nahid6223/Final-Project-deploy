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
    public class GroupPost : BaseEntity
    {
        public string? Content { get; set; }
        public string? MediaUrl { get; set; }
        public MediaType? MediaType { get; set; }

        public Guid GroupId { get; set; }
        public Group Group { get; set; } = null!;

        public Guid UserId { get; set; }
        public AppUser User { get; set; } = null!;

        public ICollection<GroupComment> Comments { get; set; } = new List<GroupComment>();
        public ICollection<PostReaction> Reactions { get; set; } = new List<PostReaction>();
    }
}
