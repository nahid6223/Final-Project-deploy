using Microsoft.AspNetCore.Identity;
using Movie.Application.Dtos.User;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class UserProfileService : IUserProfileService
    {
        private readonly UserManager<AppUser> _userManager;
        private readonly IStatisticsService _statisticsService;
        private readonly IFollowService _followService;

        public UserProfileService(UserManager<AppUser> userManager, IStatisticsService statisticsService, IFollowService followService)
        {
            _userManager = userManager;
            _statisticsService = statisticsService;
            _followService = followService;
        }

        public async Task<GetProfileDto> GetProfileAsync(Guid userId)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null) throw new KeyNotFoundException("İstifadəçi tapılmadı");

            return MapToDto(user);
        }

        public async Task<PublicProfileDto?> GetPublicProfileAsync(Guid userId, Guid? viewerId = null)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null || user.IsDeleted)
                return null;

            // Reuse the existing lifetime-stats logic for films watched; streak/points from AppUser.
            var stats = await _statisticsService.GetWrappedStatsAsync(userId, "lifetime", null);

            var followersCount = await _followService.GetFollowersCountAsync(userId);
            var followingCount = await _followService.GetFollowingCountAsync(userId);
            var isFollowedByMe = viewerId != null && viewerId.Value != userId
                && await _followService.IsFollowingAsync(viewerId.Value, userId);

            return new PublicProfileDto(
                user.Id,
                user.UserName ?? string.Empty,
                user.ProfilePictureUrl,
                user.Bio,
                user.CreatedAt,
                stats.TotalFilmsWatched,
                user.CurrentStreak,
                user.Points,
                user.IsPrivate,
                followersCount,
                followingCount,
                isFollowedByMe,
                user.SubscriptionTier
            );
        }

        public async Task<MinimalProfileDto?> GetMinimalProfileAsync(Guid userId, Guid? viewerId = null)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null || user.IsDeleted)
                return null;

            var isFollowedByMe = viewerId != null && viewerId.Value != userId
                && await _followService.IsFollowingAsync(viewerId.Value, userId);

            return new MinimalProfileDto(user.Id, user.UserName ?? string.Empty, user.ProfilePictureUrl, isFollowedByMe);
        }

        public async Task<bool> IsProfilePrivateAsync(Guid userId)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            return user != null && !user.IsDeleted && user.IsPrivate;
        }

        public async Task UpdateProfileAsync(Guid userId, UpdateProfileDto dto)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null) throw new KeyNotFoundException("İstifadəçi tapılmadı");

            if (dto.ProfilePictureUrl != null) user.ProfilePictureUrl = dto.ProfilePictureUrl;
            if (dto.Bio != null) user.Bio = dto.Bio;
            if (dto.IsPrivate != null) user.IsPrivate = dto.IsPrivate.Value;

            user.UpdatedAt = DateTime.UtcNow;

            var result = await _userManager.UpdateAsync(user);
            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                throw new InvalidOperationException(errors);
            }
        }


        public async Task<GetNotificationPreferencesDto> GetNotificationPreferencesAsync(Guid userId)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null) throw new KeyNotFoundException("İstifadəçi tapılmadı");

            return new GetNotificationPreferencesDto(
                user.NotifyStreakReminder,
                user.NotifyStreakLost,
                user.NotifyGroupPost,
                user.NotifyGroupComment,
                user.NotifyDuelResult,
                user.NotifyWeeklyMovieResult,
                user.NotifyCountryUnlocked
            );
        }

        public async Task UpdateNotificationPreferencesAsync(Guid userId, UpdateNotificationPreferencesDto dto)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null) throw new KeyNotFoundException("İstifadəçi tapılmadı");

            if (dto.NotifyStreakReminder != null) user.NotifyStreakReminder = dto.NotifyStreakReminder.Value;
            if (dto.NotifyStreakLost != null) user.NotifyStreakLost = dto.NotifyStreakLost.Value;
            if (dto.NotifyGroupPost != null) user.NotifyGroupPost = dto.NotifyGroupPost.Value;
            if (dto.NotifyGroupComment != null) user.NotifyGroupComment = dto.NotifyGroupComment.Value;
            if (dto.NotifyDuelResult != null) user.NotifyDuelResult = dto.NotifyDuelResult.Value;
            if (dto.NotifyWeeklyMovieResult != null) user.NotifyWeeklyMovieResult = dto.NotifyWeeklyMovieResult.Value;
            if (dto.NotifyCountryUnlocked != null) user.NotifyCountryUnlocked = dto.NotifyCountryUnlocked.Value;

            user.UpdatedAt = DateTime.UtcNow;

            var result = await _userManager.UpdateAsync(user);
            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                throw new InvalidOperationException(errors);
            }
        }

        private static GetProfileDto MapToDto(AppUser user)
        {
            return new GetProfileDto(
                user.Id,
                user.UserName ?? string.Empty,
                user.Email ?? string.Empty,
                user.ProfilePictureUrl,
                user.Bio,
                user.Points,
                user.Tokens,
                user.CurrentStreak,
                user.LongestStreak,
                user.IsPrivate
            );
        }
    }
}
