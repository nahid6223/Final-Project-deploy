using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Movie.Application.Dtos.GroupMember;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Social;

namespace Movie.Application.Services.Internal.Implementations
{
    public class GroupMemberService : IGroupMemberService
    {
        private readonly IGroupMemberRepository _groupMemberRepository;

        public GroupMemberService(IGroupMemberRepository groupMemberRepository)
        {
            _groupMemberRepository = groupMemberRepository;
        }

        public async Task<List<GetGroupMemberDto>> GetMembersAsync(Guid groupId)
        {
            var members = await _groupMemberRepository.GetAllAsync(
                predicate: gm => gm.GroupId == groupId,
                include: q => q.Include(gm => gm.User),
                enableTracking: false);

            // Owners first, then moderators, then members; alphabetical within a role.
            return members
                .OrderByDescending(m => m.Role)
                .ThenBy(m => m.User != null ? m.User.UserName : string.Empty)
                .Select(MapToDto)
                .ToList();
        }

        public async Task<GroupMemberRole?> GetRoleAsync(Guid groupId, Guid userId)
        {
            var member = await _groupMemberRepository.GetAsync(gm => gm.GroupId == groupId && gm.UserId == userId);
            return member?.Role;
        }

        public async Task JoinAsync(Guid groupId, Guid userId)
        {
            var exists = await _groupMemberRepository.AnyAsync(gm => gm.GroupId == groupId && gm.UserId == userId);
            if (exists) return; // idempotent

            await _groupMemberRepository.AddAsync(new GroupMember
            {
                GroupId = groupId,
                UserId = userId,
                Role = GroupMemberRole.Member,
                JoinedAt = DateTime.UtcNow
            });
            await _groupMemberRepository.SaveChangesAsync();
        }

        public async Task AddOwnerAsync(Guid groupId, Guid userId)
        {
            await _groupMemberRepository.AddAsync(new GroupMember
            {
                GroupId = groupId,
                UserId = userId,
                Role = GroupMemberRole.Owner,
                JoinedAt = DateTime.UtcNow
            });
            await _groupMemberRepository.SaveChangesAsync();
        }

        public async Task LeaveAsync(Guid groupId, Guid userId)
        {
            var member = await _groupMemberRepository.GetAsync(
                gm => gm.GroupId == groupId && gm.UserId == userId, enableTracking: true);
            if (member is null)
                throw new KeyNotFoundException("Üzvlük tapılmadı.");

            if (member.Role == GroupMemberRole.Owner)
                throw new InvalidOperationException("Qrup sahibi qrupdan çıxa bilməz. Əvvəlcə qrupu silin və ya sahibliyi ötürün.");

            _groupMemberRepository.Delete(member);
            await _groupMemberRepository.SaveChangesAsync();
        }

        public async Task ChangeRoleAsync(Guid groupId, Guid targetUserId, Guid requestingUserId, GroupMemberRole newRole)
        {
            var requester = await _groupMemberRepository.GetAsync(gm => gm.GroupId == groupId && gm.UserId == requestingUserId);
            if (requester is null || requester.Role != GroupMemberRole.Owner)
                throw new UnauthorizedAccessException("Yalnız qrup sahibi rolları dəyişə bilər.");

            if (newRole == GroupMemberRole.Owner)
                throw new InvalidOperationException("Sahiblik bu yolla verilə bilməz.");

            var target = await _groupMemberRepository.GetAsync(
                gm => gm.GroupId == groupId && gm.UserId == targetUserId, enableTracking: true);
            if (target is null)
                throw new KeyNotFoundException("Üzv tapılmadı.");
            if (target.Role == GroupMemberRole.Owner)
                throw new InvalidOperationException("Sahibin rolu dəyişdirilə bilməz.");

            target.Role = newRole; // Member <-> Moderator
            _groupMemberRepository.Update(target);
            await _groupMemberRepository.SaveChangesAsync();
        }

        public async Task RemoveMemberAsync(Guid groupId, Guid targetUserId, Guid requestingUserId)
        {
            if (targetUserId == requestingUserId)
                throw new InvalidOperationException("Özünüzü silmək üçün qrupdan çıxın.");

            var requester = await _groupMemberRepository.GetAsync(gm => gm.GroupId == groupId && gm.UserId == requestingUserId);
            if (requester is null || requester.Role < GroupMemberRole.Moderator)
                throw new UnauthorizedAccessException("Yalnız sahib və ya moderator üzv silə bilər.");

            var target = await _groupMemberRepository.GetAsync(
                gm => gm.GroupId == groupId && gm.UserId == targetUserId, enableTracking: true);
            if (target is null)
                throw new KeyNotFoundException("Üzv tapılmadı.");

            if (target.Role == GroupMemberRole.Owner)
                throw new InvalidOperationException("Qrup sahibi silinə bilməz.");

            // A moderator can only remove regular members, not fellow moderators.
            if (requester.Role == GroupMemberRole.Moderator && target.Role == GroupMemberRole.Moderator)
                throw new UnauthorizedAccessException("Moderator başqa moderatoru silə bilməz.");

            _groupMemberRepository.Delete(target);
            await _groupMemberRepository.SaveChangesAsync();
        }

        private static GetGroupMemberDto MapToDto(GroupMember gm) => new(
            gm.Id,
            gm.GroupId,
            gm.UserId,
            gm.User?.UserName ?? string.Empty,
            gm.User?.ProfilePictureUrl,
            gm.Role,
            gm.JoinedAt
        );
    }
}
