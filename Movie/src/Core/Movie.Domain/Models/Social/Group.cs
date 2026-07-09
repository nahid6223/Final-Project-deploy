using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Social
{
    public class Group : BaseEntity
    {
        public string Name { get; set; }
        public string? Description { get; set; }
        public string? IconUrl { get; set; }

        public Guid CreatedByUserId { get; set; }
        public AppUser CreatedByUser { get; set; }

        public ICollection<GroupMember> GroupMembers { get; set; } = new List<GroupMember>();
    }
}
