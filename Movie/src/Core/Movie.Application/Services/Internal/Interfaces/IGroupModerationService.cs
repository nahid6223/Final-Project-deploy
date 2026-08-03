using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Movie.Application.Dtos.GroupModeration;

namespace Movie.Application.Services.Internal.Interfaces
{
    /// <summary>Per-group moderation: reports, warnings and time-limited bans.
    /// All management actions require the requester to be the group's Owner or Moderator
    /// (mirroring the existing member-removal permission split); moderators cannot act on
    /// the Owner or on fellow moderators.</summary>
    public interface IGroupModerationService
    {
        // Reporting (any member)
        Task<GetGroupReportDto> CreateReportAsync(Guid groupId, Guid reporterId, CreateGroupReportDto dto);

        // Review + actions (Owner/Moderator)
        Task<List<GetGroupReportDto>> GetPendingReportsAsync(Guid groupId, Guid requesterId);
        Task DismissReportAsync(Guid groupId, Guid reportId, Guid requesterId);
        Task WarnAsync(Guid groupId, Guid requesterId, IssueWarningDto dto);
        Task BanAsync(Guid groupId, Guid requesterId, IssueBanDto dto);

        Task<List<GetGroupWarningDto>> GetWarningsAsync(Guid groupId, Guid requesterId);
        Task<List<GetGroupBanDto>> GetBansAsync(Guid groupId, Guid requesterId);
        Task LiftBanAsync(Guid groupId, Guid banId, Guid requesterId);

        // Enforcement helper — is the user currently under an active ban in this group?
        Task<bool> IsBannedAsync(Guid groupId, Guid userId);

        // The user's active ban window (BannedAt/BannedUntil), or null if not banned.
        Task<BanWindowDto?> GetActiveBanAsync(Guid groupId, Guid userId);
    }
}
