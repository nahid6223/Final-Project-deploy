using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Movie.Application.Dtos.GroupMember;
using Movie.Domain.Enums;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IGroupMemberService
    {
        Task<List<GetGroupMemberDto>> GetMembersAsync(Guid groupId);
        Task JoinAsync(Guid groupId, Guid userId);                 // idempotent add-as-Member
        Task LeaveAsync(Guid groupId, Guid userId);
        Task ChangeRoleAsync(Guid groupId, Guid targetUserId, Guid requestingUserId, GroupMemberRole newRole); // Owner only
        Task RemoveMemberAsync(Guid groupId, Guid targetUserId, Guid requestingUserId); // Owner or Moderator

        Task AddOwnerAsync(Guid groupId, Guid userId);             // called by GroupService.CreateAsync
        Task<GroupMemberRole?> GetRoleAsync(Guid groupId, Guid userId);
    }
}
