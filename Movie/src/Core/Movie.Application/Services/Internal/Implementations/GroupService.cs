using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Movie.Application.Common;
using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.Group;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Identity;
using Movie.Domain.Models.Social;

namespace Movie.Application.Services.Internal.Implementations
{
    public class GroupService : IGroupService
    {
        // Free tier can own up to this many groups; Pro/ProPlus are unlimited.
        private const int StandardGroupLimit = 2;

        private readonly IGroupRepository _groupRepository;
        private readonly IGroupMemberService _groupMemberService;
        private readonly IGroupBanRepository _banRepository;
        private readonly UserManager<AppUser> _userManager;
        private readonly IQuestService _questService;

        public GroupService(IGroupRepository groupRepository, IGroupMemberService groupMemberService, IGroupBanRepository banRepository, UserManager<AppUser> userManager, IQuestService questService)
        {
            _groupRepository = groupRepository;
            _groupMemberService = groupMemberService;
            _banRepository = banRepository;
            _userManager = userManager;
            _questService = questService;
        }

        private static string NewInviteCode() => Guid.NewGuid().ToString("N");

        public async Task<PagedResultDto<GetGroupDto>> GetPublicAsync(Guid? viewerId, string? search, int page, int pageSize)
        {
            // Only Public groups are discoverable; Private ones are invite-only.
            var groups = await _groupRepository.GetAllAsync(
                predicate: g => g.Visibility == GroupVisibility.Public,
                include: q => q.Include(g => g.OwnerUser).Include(g => g.GroupMembers),
                enableTracking: false);

            var filtered = string.IsNullOrWhiteSpace(search)
                ? groups
                : groups.Where(g => g.Name != null && g.Name.Contains(search.Trim(), StringComparison.OrdinalIgnoreCase)).ToList();

            var dtos = filtered
                .OrderByDescending(g => g.GroupMembers?.Count ?? 0)
                .ThenByDescending(g => g.CreatedAt)
                .Select(g => MapToDto(g, viewerId))
                .ToList();

            return PaginationHelper.ToPaged(dtos, page, pageSize);
        }

        public async Task<GetGroupDto> GetByIdAsync(Guid id, Guid? viewerId)
        {
            var group = await LoadWithMembersAsync(id);
            if (group is null) throw new KeyNotFoundException("Qrup tapılmadı.");

            // Private groups are hidden from non-members (existence not revealed).
            if (group.Visibility == GroupVisibility.Private && !IsMember(group, viewerId))
                throw new KeyNotFoundException("Qrup tapılmadı.");

            // Surface the viewer's own active ban window so the client can show a read-only notice.
            DateTime? myBannedAt = null;
            DateTime? myBanUntil = null;
            if (viewerId is Guid vid)
            {
                var now = DateTime.UtcNow;
                var ban = await _banRepository.GetAsync(
                    b => b.GroupId == id && b.UserId == vid && !b.LiftedEarly && b.BannedUntil > now);
                myBannedAt = ban?.BannedAt;
                myBanUntil = ban?.BannedUntil;
            }

            return MapToDto(group, viewerId, myBannedAt, myBanUntil);
        }

        public async Task<GetGroupDto> CreateAsync(Guid ownerId, CreateGroupDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Name))
                throw new InvalidOperationException("Qrup adı boş ola bilməz.");

            // Free-tier group cap — Pro/ProPlus are unlimited.
            var owner = await _userManager.FindByIdAsync(ownerId.ToString());
            if (owner != null && owner.SubscriptionTier == SubscriptionTier.Standard)
            {
                var owned = await _groupRepository.CountAsync(g => g.OwnerId == ownerId);
                if (owned >= StandardGroupLimit)
                    throw new InvalidOperationException("Upgrade to Pro to create more groups.");
            }

            var group = new Group
            {
                Name = dto.Name.Trim(),
                Description = dto.Description?.Trim(),
                AvatarUrl = dto.AvatarUrl?.Trim(),
                Visibility = dto.Visibility,
                OwnerId = ownerId,
                InviteCode = NewInviteCode()
            };

            await _groupRepository.AddAsync(group);
            await _groupRepository.SaveChangesAsync();

            await _groupMemberService.AddOwnerAsync(group.Id, ownerId);

            await _questService.EvaluateAsync(ownerId, QuestTriggerType.FirstGroup);

            return await GetByIdAsync(group.Id, ownerId);
        }

        public async Task<GetGroupDto> UpdateAsync(Guid id, Guid userId, UpdateGroupDto dto)
        {
            var group = await _groupRepository.GetByIdAsync(id, enableTracking: true);
            if (group is null) throw new KeyNotFoundException("Qrup tapılmadı.");

            await RequireOwnerAsync(id, userId);

            if (dto.Name != null) group.Name = dto.Name.Trim();
            if (dto.Description != null) group.Description = dto.Description.Trim();
            if (dto.AvatarUrl != null) group.AvatarUrl = dto.AvatarUrl.Trim();
            if (dto.Visibility != null) group.Visibility = dto.Visibility.Value;

            _groupRepository.Update(group);
            await _groupRepository.SaveChangesAsync();

            return await GetByIdAsync(group.Id, userId);
        }

        public async Task DeleteAsync(Guid id, Guid userId)
        {
            var group = await _groupRepository.GetByIdAsync(
                id, include: q => q.Include(g => g.GroupMembers), enableTracking: true);
            if (group is null) throw new KeyNotFoundException("Qrup tapılmadı.");

            await RequireOwnerAsync(id, userId);

            // Members are removed with the group (Part 2's chat cleanup will hang off this too).
            if (group.GroupMembers != null && group.GroupMembers.Any())
                foreach (var m in group.GroupMembers.ToList())
                    group.GroupMembers.Remove(m);

            _groupRepository.Delete(group);
            await _groupRepository.SaveChangesAsync();
        }

        public async Task JoinPublicAsync(Guid groupId, Guid userId)
        {
            var group = await _groupRepository.GetByIdAsync(groupId);
            if (group is null) throw new KeyNotFoundException("Qrup tapılmadı.");

            if (group.Visibility != GroupVisibility.Public)
                throw new InvalidOperationException("Bu qrupa yalnız dəvət linki ilə qoşulmaq olar.");

            await _groupMemberService.JoinAsync(groupId, userId);
        }

        public async Task<GetGroupDto> JoinByInviteAsync(string code, Guid userId)
        {
            if (string.IsNullOrWhiteSpace(code))
                throw new KeyNotFoundException("Dəvət kodu yanlışdır.");

            var group = await _groupRepository.GetAsync(g => g.InviteCode == code);
            if (group is null) throw new KeyNotFoundException("Dəvət kodu yanlışdır və ya köhnəlib.");

            await _groupMemberService.JoinAsync(group.Id, userId);
            return await GetByIdAsync(group.Id, userId);
        }

        public async Task<GroupInviteDto> GetInviteAsync(Guid groupId, Guid userId)
        {
            var group = await _groupRepository.GetByIdAsync(groupId, enableTracking: true);
            if (group is null) throw new KeyNotFoundException("Qrup tapılmadı.");

            await RequireModeratorAsync(groupId, userId);

            if (string.IsNullOrEmpty(group.InviteCode))
            {
                group.InviteCode = NewInviteCode();
                _groupRepository.Update(group);
                await _groupRepository.SaveChangesAsync();
            }

            return new GroupInviteDto(group.InviteCode!);
        }

        public async Task<GroupInviteDto> RegenerateInviteAsync(Guid groupId, Guid userId)
        {
            var group = await _groupRepository.GetByIdAsync(groupId, enableTracking: true);
            if (group is null) throw new KeyNotFoundException("Qrup tapılmadı.");

            await RequireModeratorAsync(groupId, userId);

            group.InviteCode = NewInviteCode();
            _groupRepository.Update(group);
            await _groupRepository.SaveChangesAsync();

            return new GroupInviteDto(group.InviteCode!);
        }

        /* ------------------------------- helpers ------------------------------- */

        private Task<Group?> LoadWithMembersAsync(Guid id) =>
            _groupRepository.GetByIdAsync(
                id, include: q => q.Include(g => g.OwnerUser).Include(g => g.GroupMembers), enableTracking: false);

        private static bool IsMember(Group group, Guid? viewerId) =>
            viewerId != null && group.GroupMembers != null && group.GroupMembers.Any(m => m.UserId == viewerId.Value);

        private async Task RequireOwnerAsync(Guid groupId, Guid userId)
        {
            var role = await _groupMemberService.GetRoleAsync(groupId, userId);
            if (role != GroupMemberRole.Owner)
                throw new UnauthorizedAccessException("Bu əməliyyat yalnız qrup sahibinə açıqdır.");
        }

        private async Task RequireModeratorAsync(Guid groupId, Guid userId)
        {
            var role = await _groupMemberService.GetRoleAsync(groupId, userId);
            if (role is null || role < GroupMemberRole.Moderator)
                throw new UnauthorizedAccessException("Bu əməliyyat üçün moderator və ya sahib olmalısınız.");
        }

        private static GetGroupDto MapToDto(Group g, Guid? viewerId, DateTime? myBannedAt = null, DateTime? myBanUntil = null)
        {
            var myMember = viewerId != null ? g.GroupMembers?.FirstOrDefault(m => m.UserId == viewerId.Value) : null;
            return new GetGroupDto(
                g.Id,
                g.Name,
                g.Description,
                g.AvatarUrl,
                g.Visibility,
                g.OwnerId,
                g.OwnerUser?.UserName ?? string.Empty,
                g.GroupMembers?.Count ?? 0,
                myMember?.Role,
                myMember != null,
                myBannedAt,
                myBanUntil,
                g.CreatedAt);
        }
    }
}
