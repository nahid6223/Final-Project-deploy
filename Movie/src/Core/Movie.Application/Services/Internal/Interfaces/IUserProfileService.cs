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
        Task UpdateProfileAsync(Guid userId, UpdateProfileDto dto);
        Task<GetNotificationPreferencesDto> GetNotificationPreferencesAsync(Guid userId);
        Task UpdateNotificationPreferencesAsync(Guid userId, UpdateNotificationPreferencesDto dto);
    }
}
