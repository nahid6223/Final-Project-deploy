using Movie.Application.Dtos.User;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IUserProfileService
    {
        Task<GetProfileDto> GetProfileAsync(Guid userId);

        /// <summary>
        /// Public-safe profile by id, or null if the user doesn't exist (→ 404).
        /// `viewerId` (the acting user, if any) is used to fill IsFollowedByMe.
        /// </summary>
        Task<PublicProfileDto?> GetPublicProfileAsync(Guid userId, Guid? viewerId = null);

        /// <summary>True if the user exists, isn't deleted, and has a private profile.</summary>
        Task<bool> IsProfilePrivateAsync(Guid userId);

        /// <summary>
        /// Bare identity (username, avatar, IsFollowedByMe) — NOT privacy-gated, so a
        /// private profile can still be shown minimally and followed. Null if not found.
        /// </summary>
        Task<MinimalProfileDto?> GetMinimalProfileAsync(Guid userId, Guid? viewerId = null);

        Task UpdateProfileAsync(Guid userId, UpdateProfileDto dto);
        Task<GetNotificationPreferencesDto> GetNotificationPreferencesAsync(Guid userId);
        Task UpdateNotificationPreferencesAsync(Guid userId, UpdateNotificationPreferencesDto dto);
        Task<StreakStatusDto> GetStreakStatusAsync(Guid userId);
    }
}
