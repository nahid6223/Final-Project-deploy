using System;

namespace Movie.Application.Dtos.User
{
    /// <summary>One row in a followers/following list.</summary>
    public record FollowUserDto(
        Guid Id,
        string Username,
        string? ProfilePictureUrl,
        bool IsFollowedByMe   // whether the acting viewer follows this listed user
    );
}
