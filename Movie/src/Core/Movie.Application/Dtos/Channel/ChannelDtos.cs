using System;
using System.Collections.Generic;
using Movie.Domain.Enums;

namespace Movie.Application.Dtos.Channel
{
    public record CreateChannelDto(string Name, string? Description);

    /// <summary>Aggregate count for a single reaction type on a post.</summary>
    public record ReactionCountDto(ReactionType Type, int Count);

    /// <summary>Body for reacting to a post — the chosen reaction type.</summary>
    public record ReactToPostDto(ReactionType Type);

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
        string? Content,
        string? ImageUrl,
        int ReactionsCount,                        // total across all types
        IReadOnlyList<ReactionCountDto> ReactionCounts, // per-type breakdown (only non-zero)
        ReactionType? MyReaction,                  // the viewer's chosen reaction, if any
        bool IsDeleted,
        string? DeletedByUsername,   // who deleted it (when IsDeleted)
        DateTime CreatedAt
    );
}
