using System;
using System.Threading.Tasks;
using Movie.Application.Dtos.Admin;
using Movie.Application.Dtos.Common;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IAdminUserService
    {
        /// <summary>Paginated user list, optionally filtered by username/email substring.</summary>
        Task<PagedResultDto<AdminUserListItemDto>> ListUsersAsync(string? search, int page, int pageSize);

        /// <summary>Grant or revoke the Moderator role. Admins are never touched.</summary>
        Task SetModeratorAsync(Guid userId, bool isModerator);

        /// <summary>
        /// Admin/moderator force-deactivation — same effect as self-service deactivation
        /// (anonymize + soft-delete) but without the target's password.
        /// </summary>
        Task DeactivateUserAsync(Guid userId);
    }
}
