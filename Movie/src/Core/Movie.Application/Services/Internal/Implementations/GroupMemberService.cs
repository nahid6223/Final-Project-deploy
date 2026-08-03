using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Movie.Application.Dtos.GroupMember;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Identity;
using Movie.Domain.Models.Social;

namespace Movie.Application.Services.Internal.Implementations
{
    public class GroupMemberService : IGroupMemberService
    {
        private const string AdminRole = "Admin";
        private const string SiteModeratorRole = "Moderator";

        private readonly IGroupMemberRepository _groupMemberRepository;
        private readonly UserManager<AppUser> _userManager;

        public GroupMemberService(IGroupMemberRepository groupMemberRepository, UserManager<AppUser> userManager)
        {
            _groupMemberRepository = groupMemberRepository;
            _userManager = userManager;
        }

        public async Task<List<GetGroupMemberDto>> GetMembersAsync(Guid groupId)
        {
            var members = await _groupMemberRepository.GetAllAsync(
                predicate: gm => gm.GroupId == groupId,
                include: q => q.Include(gm => gm.User),
                enableTracking: false);

            // Site-wide Admins/Moderators are protected from group bans (as are group Owner/Mods).
            var siteProtected = await SiteProtectedUserIdsAsync();

            // Owners first, then moderators, then members; alphabetical within a role.
            return members
                .OrderByDescending(m => m.Role)
                .ThenBy(m => m.User != null ? m.User.UserName : string.Empty)
                .Select(m => MapToDto(m, m.Role == GroupMemberRole.Member && !siteProtected.Contains(m.UserId)))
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
            // Group Owner or a site-wide Admin may change roles.
            if ((requester is null || requester.Role != GroupMemberRole.Owner) && !await IsSiteAdminAsync(requestingUserId))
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
            // Group Owner/Moderator or a site-wide Admin (treated as Owner-level) may remove members.
            var isSiteAdmin = await IsSiteAdminAsync(requestingUserId);
            if ((requester is null || requester.Role < GroupMemberRole.Moderator) && !isSiteAdmin)
                throw new UnauthorizedAccessException("Yalnız sahib və ya moderator üzv silə bilər.");
            var effectiveRole = isSiteAdmin ? GroupMemberRole.Owner : requester!.Role;

            var target = await _groupMemberRepository.GetAsync(
                gm => gm.GroupId == groupId && gm.UserId == targetUserId, enableTracking: true);
            if (target is null)
                throw new KeyNotFoundException("Üzv tapılmadı.");

            if (target.Role == GroupMemberRole.Owner)
                throw new InvalidOperationException("Qrup sahibi silinə bilməz.");

            // A group moderator can only remove regular members, not fellow moderators.
            if (effectiveRole == GroupMemberRole.Moderator && target.Role == GroupMemberRole.Moderator)
                throw new UnauthorizedAccessException("Moderator başqa moderatoru silə bilməz.");

            _groupMemberRepository.Delete(target);
            await _groupMemberRepository.SaveChangesAsync();
        }

        private async Task<bool> IsSiteAdminAsync(Guid userId)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            return user != null && await _userManager.IsInRoleAsync(user, AdminRole);
        }

        private async Task<HashSet<Guid>> SiteProtectedUserIdsAsync()
        {
            var admins = await _userManager.GetUsersInRoleAsync(AdminRole);
            var mods = await _userManager.GetUsersInRoleAsync(SiteModeratorRole);
            return admins.Select(u => u.Id).Concat(mods.Select(u => u.Id)).ToHashSet();
        }

        private static GetGroupMemberDto MapToDto(GroupMember gm, bool isBannable) => new(
            gm.Id,
            gm.GroupId,
            gm.UserId,
            gm.User?.UserName ?? string.Empty,
            gm.User?.ProfilePictureUrl,
            gm.Role,
            isBannable,
            gm.JoinedAt,
            gm.User?.SubscriptionTier ?? SubscriptionTier.Standard
        );
    }
}
