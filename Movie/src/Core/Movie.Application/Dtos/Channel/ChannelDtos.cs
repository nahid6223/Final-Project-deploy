using System;
using Movie.Domain.Enums;

namespace Movie.Application.Dtos.Channel
{
    public record CreateChannelDto(string Name, string? Description);

    public record GetChannelDto(
        Guid Id,
        string Name,
        string? Description,
        ChannelStatus Status,
        bool IsRecommended,
        Guid CreatedByUserId,
        string CreatedByUsername,
        int SubscribersCount,
        bool IsSubscribedByMe,
        DateTime CreatedAt
    );

    public record CreateChannelPostDto(string Content, string? ImageUrl);

    public record GetChannelPostDto(
        Guid Id,
        Guid ChannelId,
        Guid AuthorUserId,
        string AuthorUsername,
        string? AuthorAvatarUrl,
        string Content,
        string? ImageUrl,
        int ReactionsCount,
        bool IsReactedByMe,
        DateTime CreatedAt
    );
}
