using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Movie.Application.Common;
using Movie.Application.Dtos.GroupModeration;
using Movie.Application.Dtos.Notification;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Identity;
using Movie.Domain.Models.Social;

namespace Movie.Application.Services.Internal.Implementations
{
    public class GroupModerationService : IGroupModerationService
    {
        private const string AdminRole = "Admin";
        private const string SiteModeratorRole = "Moderator";

        private readonly IGroupReportRepository _reportRepository;
        private readonly IGroupWarningRepository _warningRepository;
        private readonly IGroupBanRepository _banRepository;
        private readonly IGroupMessageRepository _messageRepository;
        private readonly IGroupRepository _groupRepository;
        private readonly IGroupMemberService _memberService;
        private readonly INotificationService _notificationService;
        private readonly UserManager<AppUser> _userManager;

        public GroupModerationService(
            IGroupReportRepository reportRepository,
            IGroupWarningRepository warningRepository,
            IGroupBanRepository banRepository,
            IGroupMessageRepository messageRepository,
            IGroupRepository groupRepository,
            IGroupMemberService memberService,
            INotificationService notificationService,
            UserManager<AppUser> userManager)
        {
            _reportRepository = reportRepository;
            _warningRepository = warningRepository;
            _banRepository = banRepository;
            _messageRepository = messageRepository;
            _groupRepository = groupRepository;
            _memberService = memberService;
            _notificationService = notificationService;
            _userManager = userManager;
        }

        /* ------------------------------- Reporting ------------------------------- */

        public async Task<GetGroupReportDto> CreateReportAsync(Guid groupId, Guid reporterId, CreateGroupReportDto dto)
        {
            var reporterRole = await _memberService.GetRoleAsync(groupId, reporterId);
            if (reporterRole is null)
                throw new UnauthorizedAccessException("Yalnız qrup üzvləri report edə bilər.");

            if (string.IsNullOrWhiteSpace(dto.Reason))
                throw new InvalidOperationException("Report səbəbi boş ola bilməz.");

            var targetUserId = dto.TargetUserId;
            Guid? targetMessageId = null;

            // When a specific message is reported, anchor the target to that message's author
            // and validate the message belongs to this group.
            if (dto.TargetMessageId is Guid messageId)
            {
                var message = await _messageRepository.GetByIdAsync(messageId);
                if (message is null || message.GroupId != groupId)
                    throw new KeyNotFoundException("Mesaj tapılmadı.");
                targetUserId = message.SenderId;
                targetMessageId = message.Id;
            }

            if (targetUserId == reporterId)
                throw new InvalidOperationException("Özünüzü report edə bilməzsiniz.");

            var targetRole = await _memberService.GetRoleAsync(groupId, targetUserId);
            if (targetRole is null)
                throw new KeyNotFoundException("Report edilən istifadəçi bu qrupun üzvü deyil.");

            var report = new GroupReport
            {
                GroupId = groupId,
                ReporterId = reporterId,
                TargetUserId = targetUserId,
                TargetMessageId = targetMessageId,
                Reason = dto.Reason.Trim(),
                Status = GroupReportStatus.Pending
            };

            await _reportRepository.AddAsync(report);
            await _reportRepository.SaveChangesAsync();

            var created = await _reportRepository.GetByIdAsync(
                report.Id,
                include: q => q.Include(r => r.Reporter).Include(r => r.TargetUser).Include(r => r.TargetMessage));
            return MapReport(created!, 0, await IsBannableAsync(groupId, targetUserId));
        }

        public async Task<List<GetGroupReportDto>> GetPendingReportsAsync(Guid groupId, Guid requesterId)
        {
            await RequireModeratorAsync(groupId, requesterId);

            var reports = await _reportRepository.GetAllAsync(
                predicate: r => r.GroupId == groupId && r.Status == GroupReportStatus.Pending,
                include: q => q.Include(r => r.Reporter).Include(r => r.TargetUser).Include(r => r.TargetMessage),
                enableTracking: false);

            // Warning counts per target, computed once to avoid per-report queries.
            var warningCounts = (await _warningRepository.GetAllAsync(w => w.GroupId == groupId))
                .GroupBy(w => w.UserId)
                .ToDictionary(g => g.Key, g => g.Count());

            var siteProtected = await SiteProtectedUserIdsAsync();
            var memberRoles = await MemberRolesAsync(groupId);

            return reports
                .OrderByDescending(r => r.CreatedAt)
                .Select(r => MapReport(
                    r,
                    warningCounts.TryGetValue(r.TargetUserId, out var c) ? c : 0,
                    IsBannable(memberRoles.TryGetValue(r.TargetUserId, out var gr) ? gr : (GroupMemberRole?)null, siteProtected, r.TargetUserId)))
                .ToList();
        }

        public async Task DismissReportAsync(Guid groupId, Guid reportId, Guid requesterId)
        {
            await RequireModeratorAsync(groupId, requesterId);
            var report = await LoadPendingReportAsync(groupId, reportId);
            ResolveReport(report, GroupReportStatus.Dismissed, requesterId);
            _reportRepository.Update(report);
            await _reportRepository.SaveChangesAsync();
        }

        /* -------------------------------- Warnings ------------------------------- */

        public async Task WarnAsync(Guid groupId, Guid requesterId, IssueWarningDto dto)
        {
            var requesterRole = await RequireModeratorAsync(groupId, requesterId);
            await EnsureCanActOnTargetAsync(groupId, requesterRole, requesterId, dto.TargetUserId);

            if (string.IsNullOrWhiteSpace(dto.Reason))
                throw new InvalidOperationException("Xəbərdarlıq səbəbi boş ola bilməz.");

            await _warningRepository.AddAsync(new GroupWarning
            {
                GroupId = groupId,
                UserId = dto.TargetUserId,
                IssuedByUserId = requesterId,
                Reason = dto.Reason.Trim()
            });
            await _warningRepository.SaveChangesAsync();

            await ResolveReportIfAnyAsync(groupId, dto.ReportId, requesterId);

            var groupName = await GroupNameAsync(groupId);
            await _notificationService.CreateAsync(new CreateNotificationDto(
                dto.TargetUserId, NotificationType.System,
                $"Warning in {groupName}",
                $"You received a warning: {dto.Reason.Trim()}",
                $"/groups/{groupId}", groupId));
        }

        public async Task<List<GetGroupWarningDto>> GetWarningsAsync(Guid groupId, Guid requesterId)
        {
            await RequireModeratorAsync(groupId, requesterId);

            var warnings = await _warningRepository.GetAllAsync(
                predicate: w => w.GroupId == groupId,
                include: q => q.Include(w => w.User),
                enableTracking: false);

            var bannedUserIds = await ActiveBannedUserIdsAsync(groupId);
            var siteProtected = await SiteProtectedUserIdsAsync();
            var memberRoles = await MemberRolesAsync(groupId);

            return warnings
                .GroupBy(w => w.UserId)
                .Select(g =>
                {
                    var user = g.First().User;
                    return new GetGroupWarningDto(
                        g.Key,
                        user?.UserName ?? string.Empty,
                        user?.ProfilePictureUrl,
                        g.Count(),
                        g.Max(w => w.CreatedAt),
                        bannedUserIds.Contains(g.Key),
                        IsBannable(memberRoles.TryGetValue(g.Key, out var gr) ? gr : (GroupMemberRole?)null, siteProtected, g.Key));
                })
                .OrderByDescending(x => x.WarningCount)
                .ThenBy(x => x.Username)
                .ToList();
        }

        /* ---------------------------------- Bans --------------------------------- */

        public async Task BanAsync(Guid groupId, Guid requesterId, IssueBanDto dto)
        {
            var requesterRole = await RequireModeratorAsync(groupId, requesterId);
            await EnsureCanActOnTargetAsync(groupId, requesterRole, requesterId, dto.TargetUserId);

            // Group Owners/Moderators and site-wide Admins/Moderators can never be banned.
            if (!await IsBannableAsync(groupId, dto.TargetUserId))
                throw new InvalidOperationException("This user cannot be banned.");

            if (dto.DurationMinutes <= 0)
                throw new InvalidOperationException("Ban müddəti müsbət olmalıdır.");

            if (await IsBannedAsync(groupId, dto.TargetUserId))
                throw new InvalidOperationException("Bu üzv artıq banlanıb.");

            var now = DateTime.UtcNow;
            await _banRepository.AddAsync(new GroupBan
            {
                GroupId = groupId,
                UserId = dto.TargetUserId,
                BannedByUserId = requesterId,
                Reason = string.IsNullOrWhiteSpace(dto.Reason) ? null : dto.Reason.Trim(),
                BannedAt = now,
                BannedUntil = now.AddMinutes(dto.DurationMinutes),
                LiftedEarly = false,
                ExpiryNotified = false
            });
            await _banRepository.SaveChangesAsync();

            await ResolveReportIfAnyAsync(groupId, dto.ReportId, requesterId);

            var groupName = await GroupNameAsync(groupId);
            await _notificationService.CreateAsync(new CreateNotificationDto(
                dto.TargetUserId, NotificationType.System,
                $"Banned from {groupName}",
                $"You were banned from the group for {TimeSpanFormatter.Humanize(TimeSpan.FromMinutes(dto.DurationMinutes))}." +
                    (string.IsNullOrWhiteSpace(dto.Reason) ? string.Empty : $" Reason: {dto.Reason.Trim()}"),
                $"/groups/{groupId}", groupId));
        }

        public async Task<List<GetGroupBanDto>> GetBansAsync(Guid groupId, Guid requesterId)
        {
            await RequireModeratorAsync(groupId, requesterId);

            var now = DateTime.UtcNow;
            var bans = await _banRepository.GetAllAsync(
                predicate: b => b.GroupId == groupId && !b.LiftedEarly && b.BannedUntil > now,
                include: q => q.Include(b => b.User).Include(b => b.BannedByUser),
                enableTracking: false);

            return bans
                .OrderBy(b => b.BannedUntil)
                .Select(b => new GetGroupBanDto(
                    b.Id,
                    b.GroupId,
                    b.UserId,
                    b.User?.UserName ?? string.Empty,
                    b.User?.ProfilePictureUrl,
                    b.Reason,
                    b.BannedByUserId,
                    b.BannedByUser?.UserName ?? string.Empty,
                    b.BannedAt,
                    b.BannedUntil,
                    b.CreatedAt))
                .ToList();
        }

        public async Task LiftBanAsync(Guid groupId, Guid banId, Guid requesterId)
        {
            await RequireModeratorAsync(groupId, requesterId);

            var ban = await _banRepository.GetAsync(
                b => b.Id == banId && b.GroupId == groupId, enableTracking: true);
            if (ban is null)
                throw new KeyNotFoundException("Ban tapılmadı.");
            if (ban.LiftedEarly || ban.BannedUntil <= DateTime.UtcNow)
                throw new InvalidOperationException("Bu ban artıq aktiv deyil.");

            ban.LiftedEarly = true;
            ban.LiftedByUserId = requesterId;
            _banRepository.Update(ban);
            await _banRepository.SaveChangesAsync();

            var groupName = await GroupNameAsync(groupId);
            await _notificationService.CreateAsync(new CreateNotificationDto(
                ban.UserId, NotificationType.System,
                $"Ban lifted in {groupName}",
                "Your ban was lifted early — you can participate in the group again.",
                $"/groups/{groupId}", groupId));
        }

        public async Task<bool> IsBannedAsync(Guid groupId, Guid userId)
        {
            var now = DateTime.UtcNow;
            return await _banRepository.AnyAsync(
                b => b.GroupId == groupId && b.UserId == userId && !b.LiftedEarly && b.BannedUntil > now);
        }

        public async Task<BanWindowDto?> GetActiveBanAsync(Guid groupId, Guid userId)
        {
            var now = DateTime.UtcNow;
            var ban = await _banRepository.GetAsync(
                b => b.GroupId == groupId && b.UserId == userId && !b.LiftedEarly && b.BannedUntil > now);
            return ban is null ? null : new BanWindowDto(ban.BannedAt, ban.BannedUntil);
        }

        /* -------------------------------- Helpers -------------------------------- */

        private async Task<GroupMemberRole> RequireModeratorAsync(Guid groupId, Guid requesterId)
        {
            var role = await _memberService.GetRoleAsync(groupId, requesterId);
            if (role is not null && role >= GroupMemberRole.Moderator)
                return role.Value;

            // Site-wide Admins may moderate any group (treated as Owner-level).
            var user = await _userManager.FindByIdAsync(requesterId.ToString());
            if (user != null && await _userManager.IsInRoleAsync(user, AdminRole))
                return GroupMemberRole.Owner;

            throw new UnauthorizedAccessException("Yalnız qrup sahibi və ya moderatoru bu əməliyyatı edə bilər.");
        }

        // Parallels RemoveMemberAsync: can't target yourself, the Owner, and a moderator
        // can't act on a fellow moderator.
        private async Task EnsureCanActOnTargetAsync(Guid groupId, GroupMemberRole requesterRole, Guid requesterId, Guid targetUserId)
        {
            if (targetUserId == requesterId)
                throw new InvalidOperationException("Özünüzə qarşı bu əməliyyatı edə bilməzsiniz.");

            var targetRole = await _memberService.GetRoleAsync(groupId, targetUserId);
            if (targetRole is null)
                throw new KeyNotFoundException("Üzv tapılmadı.");
            if (targetRole == GroupMemberRole.Owner)
                throw new InvalidOperationException("Qrup sahibinə qarşı bu əməliyyat edilə bilməz.");
            if (requesterRole == GroupMemberRole.Moderator && targetRole == GroupMemberRole.Moderator)
                throw new UnauthorizedAccessException("Moderator başqa moderatora qarşı bu əməliyyatı edə bilməz.");
        }

        private async Task<GroupReport> LoadPendingReportAsync(Guid groupId, Guid reportId)
        {
            var report = await _reportRepository.GetAsync(
                r => r.Id == reportId && r.GroupId == groupId, enableTracking: true);
            if (report is null)
                throw new KeyNotFoundException("Report tapılmadı.");
            if (report.Status != GroupReportStatus.Pending)
                throw new InvalidOperationException("Bu report artıq baxılıb.");
            return report;
        }

        private async Task ResolveReportIfAnyAsync(Guid groupId, Guid? reportId, Guid requesterId)
        {
            if (reportId is not Guid id) return;
            var report = await _reportRepository.GetAsync(
                r => r.Id == id && r.GroupId == groupId, enableTracking: true);
            if (report is null || report.Status != GroupReportStatus.Pending) return; // best-effort
            ResolveReport(report, GroupReportStatus.Resolved, requesterId);
            _reportRepository.Update(report);
            await _reportRepository.SaveChangesAsync();
        }

        private static void ResolveReport(GroupReport report, GroupReportStatus status, Guid requesterId)
        {
            report.Status = status;
            report.ResolvedByUserId = requesterId;
            report.ResolvedAt = DateTime.UtcNow;
        }

        private async Task<HashSet<Guid>> ActiveBannedUserIdsAsync(Guid groupId)
        {
            var now = DateTime.UtcNow;
            var bans = await _banRepository.GetAllAsync(
                b => b.GroupId == groupId && !b.LiftedEarly && b.BannedUntil > now);
            return bans.Select(b => b.UserId).ToHashSet();
        }

        private async Task<string> GroupNameAsync(Guid groupId)
        {
            var group = await _groupRepository.GetByIdAsync(groupId);
            return group?.Name ?? "the group";
        }

        /* ---------------------- Ban-eligibility (protection) --------------------- */

        // Only a plain group Member who isn't a site-wide Admin/Moderator can be banned;
        // group Owners/Moderators and site staff are protected.
        private async Task<bool> IsBannableAsync(Guid groupId, Guid userId)
        {
            var groupRole = await _memberService.GetRoleAsync(groupId, userId);
            if (groupRole != GroupMemberRole.Member) return false; // Owner/Moderator or non-member

            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null) return false;
            if (await _userManager.IsInRoleAsync(user, AdminRole) || await _userManager.IsInRoleAsync(user, SiteModeratorRole))
                return false;

            return true;
        }

        private static bool IsBannable(GroupMemberRole? groupRole, HashSet<Guid> siteProtectedUserIds, Guid userId)
            => groupRole == GroupMemberRole.Member && !siteProtectedUserIds.Contains(userId);

        private async Task<HashSet<Guid>> SiteProtectedUserIdsAsync()
        {
            var admins = await _userManager.GetUsersInRoleAsync(AdminRole);
            var mods = await _userManager.GetUsersInRoleAsync(SiteModeratorRole);
            return admins.Select(u => u.Id).Concat(mods.Select(u => u.Id)).ToHashSet();
        }

        private async Task<Dictionary<Guid, GroupMemberRole>> MemberRolesAsync(Guid groupId)
        {
            var members = await _memberService.GetMembersAsync(groupId);
            return members.ToDictionary(m => m.UserId, m => m.Role);
        }

        private static GetGroupReportDto MapReport(GroupReport r, int targetWarningCount, bool targetIsBannable) => new(
            r.Id,
            r.GroupId,
            r.ReporterId,
            r.Reporter?.UserName ?? string.Empty,
            r.TargetUserId,
            r.TargetUser?.UserName ?? string.Empty,
            r.TargetUser?.ProfilePictureUrl,
            r.TargetMessageId,
            // Show the actual message text for context; a soft-deleted message carries none.
            r.TargetMessage is { IsDeleted: false } ? r.TargetMessage.Content : null,
            r.TargetMessage?.IsDeleted ?? false,
            r.Reason,
            r.Status,
            targetWarningCount,
            targetIsBannable,
            r.CreatedAt);
    }
}
