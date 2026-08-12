using System;

namespace Movie.Application.Dtos.User
{
    /// <summary>
    /// The bare, non-private identity of a user — safe to return even for a private
    /// profile so it can be recognized and followed. No stats/reviews/anything else.
    /// </summary>
    public record MinimalProfileDto(
        Guid Id,
        string Username,
        string? ProfilePictureUrl,
        bool IsFollowedByMe,          // viewer is an ACCEPTED follower
        bool HasPendingFollowRequest  // viewer has a request awaiting this user's approval
    );
}
