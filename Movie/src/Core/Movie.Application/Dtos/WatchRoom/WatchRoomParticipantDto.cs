using System;

namespace Movie.Application.Dtos.WatchRoom
{
    /// <summary>A currently-seated participant. UserId is included so the client can highlight
    /// "you" and render avatars; usernames/avatars are already public profile data.</summary>
    public record WatchRoomParticipantDto(
        Guid UserId,
        string Username,
        string? AvatarUrl,
        int SeatNumber,
        DateTime JoinedAt
    );
}
