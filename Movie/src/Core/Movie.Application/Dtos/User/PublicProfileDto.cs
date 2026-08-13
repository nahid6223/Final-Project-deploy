using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using Movie.Domain.Enums;

namespace Movie.Application.Dtos.User
{
    /// <summary>
    /// Public-safe profile for GET /api/Users/{userId}/profile — no email or other
    /// private fields. Stats are a small lifetime subset (films watched from the
    /// existing stats logic; streak/points straight from AppUser).
    /// </summary>
    public record PublicProfileDto(
        Guid Id,
        string Username,
        string? ProfilePictureUrl,
        string? Bio,
        DateTime JoinedAt,
        int TotalFilmsWatched,
        int CurrentStreak,
        int Points,
        bool IsPrivate,
        int FollowersCount,
        int FollowingCount,
        bool IsFollowedByMe,  // whether the acting viewer follows this profile's owner (accepted)
        SubscriptionTier SubscriptionTier,
        string? EquippedFrameName,
        bool HasPendingFollowRequest,  // viewer has a request awaiting this user's approval
        string? EquippedTextColorName,
        string? EquippedEmoji,
        string? EquippedAccessoryName
    );
}
