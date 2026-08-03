using System;

namespace Movie.Application.Dtos.Group
{
    public record SendGroupMessageDto(
        string? Content,
        string? ImageUrl,
        string? VideoUrl,
        Guid? ReplyToMessageId = null);

    public record GetGroupMessageDto(
        Guid Id,
        Guid GroupId,
        Guid SenderId,
        string SenderUsername,
        string? SenderAvatarUrl,
        string? Content,
        string? ImageUrl,
        string? VideoUrl,
        bool IsDeleted,
        string? DeletedByUsername,   // who deleted it (when IsDeleted)
        DateTime CreatedAt,
        // Reply preview — denormalized at query time (not stored). Null when this
        // message isn't a reply. ReplyToIsDeleted lets the client show a
        // "message deleted" placeholder instead of the excerpt.
        Guid? ReplyToMessageId = null,
        string? ReplyToSenderUsername = null,
        string? ReplyToExcerpt = null,
        bool ReplyToIsDeleted = false
    );
}
