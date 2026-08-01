using System;

namespace Movie.Application.Dtos.Admin
{
    /// <summary>One row in the admin user-management table.</summary>
    public record AdminUserListItemDto(
        Guid Id,
        string Username,
        string Email,
        string Role,        // highest of Admin > Moderator > User
        bool IsDeleted      // true = deactivated
    );
}
