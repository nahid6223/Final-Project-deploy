using System;
using Movie.Domain.Models.Identity;

namespace Movie.Application.Common
{
    /// <summary>
    /// The shared field mutations that deactivate an account: anonymize the email, drop
    /// confirmation, and soft-delete. Used by both self-service deactivation (with a
    /// password check) and admin force-deactivation (without one), so the two paths can
    /// never drift apart. Caller is responsible for persisting via UserManager.UpdateAsync.
    /// </summary>
    public static class UserDeactivation
    {
        public static void Apply(AppUser user)
        {
            var anonymizedEmail = $"deleted_{Guid.NewGuid():N}@reel.deactivated";

            user.Email = anonymizedEmail;
            user.NormalizedEmail = anonymizedEmail.ToUpper();
            user.EmailConfirmed = false;
            user.IsDeleted = true;
            user.UpdatedAt = DateTime.UtcNow;
        }
    }
}
