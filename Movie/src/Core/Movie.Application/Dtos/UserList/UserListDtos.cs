using System;
using System.Collections.Generic;

namespace Movie.Application.Dtos.UserList
{
    public record CreateUserListDto(string Name, string? Description);

    public record UpdateUserListDto(string Name, string? Description, string? CoverImageUrl);

    public record AddListItemDto(Guid? FilmId, Guid? SeriesId);

    public record ReorderListItemsDto(List<Guid> ItemIds);

    /// <summary>Compact card for the owner's "My Lists" grid. ContentIds lets the
    /// "Add to List" popover show a checkmark for lists already holding an item.</summary>
    public record UserListSummaryDto(
        Guid Id,
        string Name,
        string? CoverImageUrl,   // resolved: explicit cover, else first item's poster
        int ItemCount,
        List<Guid> ContentIds
    );

    /// <summary>One entry in a list — a film or series summary. ContentType is "film"|"series".</summary>
    public record UserListItemDto(
        Guid Id,
        string ContentType,
        Guid ContentId,
        string Title,
        string? PosterUrl,
        double? ImdbRating,
        int SortOrder
    );

    /// <summary>Full list, viewable by anyone with the id/link.</summary>
    public record UserListDetailDto(
        Guid Id,
        string Name,
        string? Description,
        string? CoverImageUrl,   // resolved (see summary)
        Guid OwnerUserId,
        string OwnerUsername,
        DateTime CreatedAt,
        List<UserListItemDto> Items
    );
}
