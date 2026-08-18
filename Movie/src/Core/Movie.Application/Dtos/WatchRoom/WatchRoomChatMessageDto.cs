using System;

namespace Movie.Application.Dtos.WatchRoom
{
    /// <summary>An ephemeral in-room chat line. Never persisted — built on the fly and broadcast.</summary>
    public record WatchRoomChatMessageDto(
        Guid UserId,
        string Username,
        string? AvatarUrl,
        string Message,
        DateTime SentAt
    );
}
