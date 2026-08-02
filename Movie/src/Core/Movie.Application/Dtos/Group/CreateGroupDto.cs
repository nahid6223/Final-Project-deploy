using Movie.Domain.Enums;

namespace Movie.Application.Dtos.Group
{
    // IDOR-safe: the owner is the JWT user, never sent in the body.
    public record CreateGroupDto(
        string Name,
        string? Description,
        string? AvatarUrl,
        GroupVisibility Visibility
    );
}
