using System;
using Movie.Domain.Enums;

namespace Movie.Application.Dtos.GroupModeration
{
    /* --------------------------------- Reports --------------------------------- */

    // Reporter is the JWT user. TargetMessageId is optional (message-specific report).
    public record CreateGroupReportDto(Guid TargetUserId, Guid? TargetMessageId, string Reason);

    public record GetGroupReportDto(
        Guid Id,
        Guid GroupId,
        Guid ReporterId,
        string ReporterUsername,
        Guid TargetUserId,
        string TargetUsername,
        string? TargetAvatarUrl,
        Guid? TargetMessageId,
        string? TargetMessageContent,   // actual text of the reported message, for reviewer context
        bool TargetMessageIsDeleted,
        string Reason,
        GroupReportStatus Status,
        int TargetWarningCount,         // warnings the target already holds in this group
        bool TargetIsBannable,          // false for group Owner/Mod and site Admin/Mod
        DateTime CreatedAt
    );

    /* -------------------------------- Warnings --------------------------------- */

    // Issue a warning to a member; optionally resolves the originating report.
    public record IssueWarningDto(Guid TargetUserId, string Reason, Guid? ReportId);

    public record GetGroupWarningDto(
        Guid UserId,
        string Username,
        string? ProfilePictureUrl,
        int WarningCount,
        DateTime? LastWarnedAt,
        bool IsCurrentlyBanned,
        bool IsBannable          // false for group Owner/Mod and site Admin/Mod
    );

    /* ---------------------------------- Bans ----------------------------------- */

    // Issue a ban. DurationMinutes is required (> 0) — no permanent group bans.
    public record IssueBanDto(Guid TargetUserId, int DurationMinutes, string? Reason, Guid? ReportId);

    // Minimal active-ban window used for enforcement messaging (send-blocked notice).
    public record BanWindowDto(DateTime BannedAt, DateTime BannedUntil);

    public record GetGroupBanDto(
        Guid Id,
        Guid GroupId,
        Guid UserId,
        string Username,
        string? ProfilePictureUrl,
        string? Reason,
        Guid BannedByUserId,
        string BannedByUsername,
        DateTime BannedAt,
        DateTime BannedUntil,   // client computes remaining time from this
        DateTime CreatedAt
    );
}
