using System;

namespace Movie.Application.Dtos.Group
{
    public record SendGroupMessageDto(string? Content, string? ImageUrl, string? VideoUrl);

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
        DateTime CreatedAt
    );
}
