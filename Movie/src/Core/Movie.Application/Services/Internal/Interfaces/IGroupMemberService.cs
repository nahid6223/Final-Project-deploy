using Movie.Application.Dtos.GroupMember;
using Movie.Domain.Enums;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IGroupMemberService
    {
        Task<List<GetGroupMemberDto>> GetMembersAsync(Guid groupId);
        Task JoinAsync(Guid groupId, Guid userId);
        Task LeaveAsync(Guid groupId, Guid userId);
        Task ChangeRoleAsync(Guid groupId, Guid targetUserId, Guid requestingUserId, GroupMemberRole newRole);

        // Owner-i avtomatik əlavə etmək üçün GroupService tərəfindən çağırılır
        Task AddOwnerAsync(Guid groupId, Guid userId);
    }
}
