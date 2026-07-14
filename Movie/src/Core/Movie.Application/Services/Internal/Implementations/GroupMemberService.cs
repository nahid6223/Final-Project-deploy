using Microsoft.EntityFrameworkCore;
using Movie.Application.Dtos.GroupMember;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Social;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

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

            return members.Select(MapToDto).ToList();
        }

        public async Task JoinAsync(Guid groupId, Guid userId)
        {
            var exists = await _groupMemberRepository.AnyAsync(
                gm => gm.GroupId == groupId && gm.UserId == userId);

            if (exists)
                throw new InvalidOperationException("İstifadəçi artıq bu qrupun üzvüdür.");

            var member = new GroupMember
            {
                GroupId = groupId,
                UserId = userId,
                Role = GroupMemberRole.Member,
                JoinedAt = DateTime.UtcNow
            };

            await _groupMemberRepository.AddAsync(member);
            await _groupMemberRepository.SaveChangesAsync();
        }

        public async Task AddOwnerAsync(Guid groupId, Guid userId)
        {
            var member = new GroupMember
            {
                GroupId = groupId,
                UserId = userId,
                Role = GroupMemberRole.Owner,
                JoinedAt = DateTime.UtcNow
            };

            await _groupMemberRepository.AddAsync(member);
            await _groupMemberRepository.SaveChangesAsync();
        }

        public async Task LeaveAsync(Guid groupId, Guid userId)
        {
            var member = await _groupMemberRepository.GetAsync(
                gm => gm.GroupId == groupId && gm.UserId == userId,
                enableTracking: true);

            if (member is null)
                throw new KeyNotFoundException("Üzvlük tapılmadı.");

            if (member.Role == GroupMemberRole.Owner)
                throw new InvalidOperationException("Qrup sahibi qrupdan çıxa bilməz. Əvvəlcə sahibliyi başqasına ötürün və ya qrupu silin.");

            _groupMemberRepository.Delete(member);
            await _groupMemberRepository.SaveChangesAsync();
        }

        public async Task ChangeRoleAsync(Guid groupId, Guid targetUserId, Guid requestingUserId, GroupMemberRole newRole)
        {
            var requester = await _groupMemberRepository.GetAsync(
                gm => gm.GroupId == groupId && gm.UserId == requestingUserId);

            if (requester is null || requester.Role != GroupMemberRole.Owner)
                throw new UnauthorizedAccessException("Yalnız qrup sahibi rolları dəyişə bilər.");

            var target = await _groupMemberRepository.GetAsync(
                gm => gm.GroupId == groupId && gm.UserId == targetUserId,
                enableTracking: true);

            if (target is null)
                throw new KeyNotFoundException("Üzv tapılmadı.");

            if (target.Role == GroupMemberRole.Owner)
                throw new InvalidOperationException("Sahibin rolunu bu yolla dəyişmək olmaz.");

            target.Role = newRole;
            _groupMemberRepository.Update(target);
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
