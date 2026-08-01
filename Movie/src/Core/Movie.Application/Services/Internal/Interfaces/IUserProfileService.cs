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

        /// <summary>Public-safe profile by id, or null if the user doesn't exist (→ 404).</summary>
        Task<PublicProfileDto?> GetPublicProfileAsync(Guid userId);

        /// <summary>True if the user exists, isn't deleted, and has a private profile.</summary>
        Task<bool> IsProfilePrivateAsync(Guid userId);

        Task UpdateProfileAsync(Guid userId, UpdateProfileDto dto);
        Task<GetNotificationPreferencesDto> GetNotificationPreferencesAsync(Guid userId);
        Task UpdateNotificationPreferencesAsync(Guid userId, UpdateNotificationPreferencesDto dto);
    }
}
