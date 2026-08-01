using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Movie.Application.Common;
using Movie.Application.Dtos.Admin;
using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.Notification;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Models.Identity;

namespace Movie.Application.Services.Internal.Implementations
{
    public class AdminUserService : IAdminUserService
    {
        private const string AdminRole = "Admin";
        private const string ModeratorRole = "Moderator";

        private readonly UserManager<AppUser> _userManager;
        private readonly INotificationService _notificationService;

        public AdminUserService(UserManager<AppUser> userManager, INotificationService notificationService)
        {
            _userManager = userManager;
            _notificationService = notificationService;
        }

        public async Task<PagedResultDto<AdminUserListItemDto>> ListUsersAsync(string? search, int page, int pageSize)
        {
            if (page < 1) page = 1;
            if (pageSize < 1) pageSize = 20;

            var query = _userManager.Users.AsQueryable();

            if (!string.IsNullOrWhiteSpace(search))
            {
                var s = search.Trim();
                query = query.Where(u =>
                    (u.UserName != null && u.UserName.Contains(s)) ||
                    (u.Email != null && u.Email.Contains(s)));
            }

            var total = await query.CountAsync();

            var users = await query
                .OrderBy(u => u.UserName)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var items = new List<AdminUserListItemDto>(users.Count);
            foreach (var user in users)
            {
                var roles = await _userManager.GetRolesAsync(user);
                items.Add(new AdminUserListItemDto(
                    user.Id,
                    user.UserName ?? string.Empty,
                    user.Email ?? string.Empty,
                    HighestRole(roles),
                    user.IsDeleted));
            }

            var totalPages = (int)Math.Ceiling(total / (double)pageSize);
            return new PagedResultDto<AdminUserListItemDto>(items, total, page, pageSize, totalPages);
        }

        public async Task SetModeratorAsync(Guid userId, bool isModerator)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null)
                throw new KeyNotFoundException("İstifadəçi tapılmadı.");

            // Admins are managed elsewhere — never grant/revoke Moderator against an Admin.
            if (await _userManager.IsInRoleAsync(user, AdminRole))
                throw new InvalidOperationException("Admin istifadəçinin rolu bu paneldən dəyişdirilə bilməz.");

            var alreadyModerator = await _userManager.IsInRoleAsync(user, ModeratorRole);

            IdentityResult result;
            if (isModerator && !alreadyModerator)
                result = await _userManager.AddToRoleAsync(user, ModeratorRole);
            else if (!isModerator && alreadyModerator)
                result = await _userManager.RemoveFromRoleAsync(user, ModeratorRole);
            else
                return; // already in the requested state

            if (!result.Succeeded)
                throw new InvalidOperationException(string.Join(", ", result.Errors.Select(e => e.Description)));

            // Roles are baked into the JWT at login, so the change only takes effect on the
            // next sign-in. Notify the user (in lieu of token invalidation) to re-login.
            var (title, message) = isModerator
                ? ("Moderator role granted",
                    "You've been made a Moderator by an Admin — please log out and log back in for the change to take effect.")
                : ("Moderator role removed",
                    "Your Moderator role has been removed by an Admin — please log out and log back in for the change to take effect.");

            await _notificationService.CreateAsync(
                new CreateNotificationDto(userId, NotificationType.System, title, message, ActionUrl: null, RelatedEntityId: null));
        }

        public async Task DeactivateUserAsync(Guid userId)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null)
                throw new KeyNotFoundException("İstifadəçi tapılmadı.");

            if (user.IsDeleted)
                throw new InvalidOperationException("İstifadəçi artıq deaktivdir.");

            // Admin accounts can't be force-deactivated from here (also blocks a moderator
            // from deactivating an admin).
            if (await _userManager.IsInRoleAsync(user, AdminRole))
                throw new InvalidOperationException("Admin hesabı bu paneldən deaktiv edilə bilməz.");

            UserDeactivation.Apply(user);

            var result = await _userManager.UpdateAsync(user);
            if (!result.Succeeded)
                throw new InvalidOperationException(string.Join(", ", result.Errors.Select(e => e.Description)));
        }

        private static string HighestRole(IList<string> roles)
        {
            if (roles.Contains(AdminRole)) return AdminRole;
            if (roles.Contains(ModeratorRole)) return ModeratorRole;
            return "User";
        }
    }
}
