using Movie.Domain.Enums;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.GroupMember
{
    public record GetGroupMemberDto(
    Guid Id,
    Guid GroupId,
    Guid UserId,
    string Username,
    string? ProfilePictureUrl,
    GroupMemberRole Role,
    bool IsBannable,   // false for group Owner/Mod and site Admin/Mod
    DateTime JoinedAt,
    SubscriptionTier SubscriptionTier
);
}
