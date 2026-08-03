using System;
using Movie.Domain.Enums;
using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;

namespace Movie.Domain.Models.Social
{
    /// <summary>A member's report against another member, optionally tied to a specific
    /// message. Reviewed by the group's Owner/Moderator, who dismisses it or acts (warn/ban).</summary>
    public class GroupReport : BaseEntity
    {
        public Guid GroupId { get; set; }
        public Group Group { get; set; } = null!;

        public Guid ReporterId { get; set; }
        public AppUser Reporter { get; set; } = null!;

        public Guid TargetUserId { get; set; }
        public AppUser TargetUser { get; set; } = null!;

        // When the report is about a specific message (null = a general report about the user).
        public Guid? TargetMessageId { get; set; }
        public GroupMessage? TargetMessage { get; set; }

        public string Reason { get; set; } = null!;
        public GroupReportStatus Status { get; set; } = GroupReportStatus.Pending;

        // Who resolved/dismissed it (audit). Null while Pending.
        public Guid? ResolvedByUserId { get; set; }
        public AppUser? ResolvedByUser { get; set; }
        public DateTime? ResolvedAt { get; set; }
    }
}
