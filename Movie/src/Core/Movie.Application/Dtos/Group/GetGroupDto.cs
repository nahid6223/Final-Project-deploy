using System;
using Movie.Domain.Enums;

namespace Movie.Application.Dtos.Group
{
    public record GetGroupDto(
        Guid Id,
        string Name,
        string? Description,
        string? AvatarUrl,
        GroupVisibility Visibility,
        Guid OwnerId,
        string OwnerUsername,
        int MemberCount,
        GroupMemberRole? MyRole,   // the viewer's role in this group, or null if not a member
        bool IsMember,
        DateTime? MyBannedAt,      // start of the viewer's active ban (detail view only)
        DateTime? MyBanUntil,      // end of the viewer's active ban (detail view only)
        DateTime CreatedAt
    );
}
