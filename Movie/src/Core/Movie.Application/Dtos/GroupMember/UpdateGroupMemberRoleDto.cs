using Movie.Domain.Enums;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.GroupMember
{
    public record UpdateGroupMemberRoleDto(
    GroupMemberRole NewRole
);
}
