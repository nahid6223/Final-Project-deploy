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
        public string Content { get; set; }
        public string? ImageUrl { get; set; }

        public Guid GroupId { get; set; }
        public Group Group { get; set; }

        public Guid UserId { get; set; }
        public AppUser User { get; set; }

        public ICollection<GroupComment> Comments { get; set; } = new List<GroupComment>();
    }
}
