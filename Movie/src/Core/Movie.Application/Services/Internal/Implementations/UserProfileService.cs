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
        private readonly IQuestService _questService;
        private readonly IUserInventoryService _inventoryService;

        public UserProfileService(UserManager<AppUser> userManager, IStatisticsService statisticsService, IFollowService followService, IQuestService questService, IUserInventoryService inventoryService)
        {
            _userManager = userManager;
            _statisticsService = statisticsService;
            _followService = followService;
            _questService = questService;
            _inventoryService = inventoryService;
        }

        public async Task<GetProfileDto> GetProfileAsync(Guid userId)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null) throw new KeyNotFoundException("İstifadəçi tapılmadı");

            var frameName = await _inventoryService.GetEquippedFrameNameAsync(userId);
            var textColorName = await _inventoryService.GetEquippedTextColorNameAsync(userId);
            var emoji = await _inventoryService.GetEquippedEmojiAsync(userId);
            var accessoryName = await _inventoryService.GetEquippedAccessoryNameAsync(userId);
            return MapToDto(user, frameName, textColorName, emoji, accessoryName);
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
            var hasPendingRequest = viewerId != null && viewerId.Value != userId && !isFollowedByMe
                && await _followService.HasPendingRequestAsync(viewerId.Value, userId);
            var frameName = await _inventoryService.GetEquippedFrameNameAsync(userId);
            var textColorName = await _inventoryService.GetEquippedTextColorNameAsync(userId);
            var emoji = await _inventoryService.GetEquippedEmojiAsync(userId);
            var accessoryName = await _inventoryService.GetEquippedAccessoryNameAsync(userId);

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
                user.SubscriptionTier,
                frameName,
                hasPendingRequest,
                textColorName,
                emoji,
                accessoryName
            );
        }

        public async Task<MinimalProfileDto?> GetMinimalProfileAsync(Guid userId, Guid? viewerId = null)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null || user.IsDeleted)
                return null;

            var isFollowedByMe = viewerId != null && viewerId.Value != userId
                && await _followService.IsFollowingAsync(viewerId.Value, userId);
            var hasPendingRequest = viewerId != null && viewerId.Value != userId && !isFollowedByMe
                && await _followService.HasPendingRequestAsync(viewerId.Value, userId);

            return new MinimalProfileDto(user.Id, user.UserName ?? string.Empty, user.ProfilePictureUrl, isFollowedByMe, hasPendingRequest);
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

            // Username change (no rename existed before). Case-insensitive uniqueness via the normalized
            // lookup, excluding the user themselves; keep NormalizedUserName in sync for login + the unique index.
            if (dto.Username != null)
            {
                var newName = dto.Username.Trim();
                if (string.IsNullOrEmpty(newName))
                    throw new InvalidOperationException("Username cannot be empty.");

                if (!string.Equals(newName, user.UserName, StringComparison.OrdinalIgnoreCase))
                {
                    // Format: ASCII letters + digits only, and at least one letter (never digits-only).
                    // Checked before the uniqueness lookup so a clear format error wins.
                    if (!System.Text.RegularExpressions.Regex.IsMatch(newName, "^[a-zA-Z0-9]+$"))
                        throw new InvalidOperationException("Username can only contain letters and digits — no spaces or special characters.");
                    if (!newName.Any(char.IsAsciiLetter))
                        throw new InvalidOperationException("Username must contain at least one letter.");

                    var clash = await _userManager.FindByNameAsync(newName);
                    if (clash != null && clash.Id != userId)
                        throw new InvalidOperationException("That username is already taken.");

                    user.UserName = newName;
                    user.NormalizedUserName = _userManager.NormalizeName(newName);
                }
            }

            user.UpdatedAt = DateTime.UtcNow;

            var result = await _userManager.UpdateAsync(user);
            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                throw new InvalidOperationException(errors);
            }

            // Frame equip is gated by UpdateFrame so we can distinguish "unequip" (null) from "no change".
            if (dto.UpdateFrame == true)
                await _inventoryService.SetEquippedFrameAsync(userId, dto.EquippedFrameInventoryId);

            // "Complete profile" one-time quest — satisfied once bio AND avatar are both set.
            await _questService.EvaluateAsync(userId, Movie.Domain.Enums.QuestTriggerType.CompleteProfile);
        }


        public async Task<StreakStatusDto> GetStreakStatusAsync(Guid userId)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null) throw new KeyNotFoundException("İstifadəçi tapılmadı");

            return new StreakStatusDto(
                user.CurrentStreak,
                user.LongestStreak,
                user.LastWatchDate,
                user.HasStreakFreeze
            );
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

        private static GetProfileDto MapToDto(AppUser user, string? equippedFrameName, string? equippedTextColorName,
            string? equippedEmoji, string? equippedAccessoryName)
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
                user.IsPrivate,
                equippedFrameName,
                equippedTextColorName,
                equippedEmoji,
                equippedAccessoryName
            );
        }
    }
}
