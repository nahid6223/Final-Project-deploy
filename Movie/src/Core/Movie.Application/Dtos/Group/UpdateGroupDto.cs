using Movie.Domain.Enums;

namespace Movie.Application.Dtos.Group
{
    public record UpdateGroupDto(
        string? Name,
        string? Description,
        string? AvatarUrl,
        GroupVisibility? Visibility
    );
}
