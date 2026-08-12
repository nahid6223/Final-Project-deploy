using System;

namespace Movie.Application.Dtos.User
{
    /// <summary>One incoming follow request in the target user's requests inbox.</summary>
    public record FollowRequestDto(
        Guid RequesterId,
        string Username,
        string? ProfilePictureUrl,
        DateTime RequestedAt
    );
}
