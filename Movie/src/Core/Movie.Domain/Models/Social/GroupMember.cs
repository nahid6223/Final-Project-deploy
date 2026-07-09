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
    public class GroupMember : BaseEntity
    {
        public Guid GroupId { get; set; }
        public Group Group { get; set; }

        public Guid UserId { get; set; }
        public AppUser User { get; set; }

        public DateTime JoinedAt { get; set; }
        public GroupMemberRole Role { get; set; } = GroupMemberRole.Member;
    }
}
