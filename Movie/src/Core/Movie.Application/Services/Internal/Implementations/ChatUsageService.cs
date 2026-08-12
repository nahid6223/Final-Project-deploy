using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Identity;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Application.Settings;
using Movie.Domain.Models.Identity;

namespace Movie.Application.Services.Internal.Implementations
{
    public class ChatUsageService : IChatUsageService
    {
        private readonly UserManager<AppUser> _userManager;

        public ChatUsageService(UserManager<AppUser> userManager)
        {
            _userManager = userManager;
        }

        public async Task<ChatQuotaResult> TryConsumeAsync(Guid userId)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString())
                ?? throw new KeyNotFoundException("İstifadəçi tapılmadı.");

            var limit = SubscriptionPolicy.DailyChatLimit(user.SubscriptionTier);

            // Pro Plus (unlimited): never blocked, and we don't bother persisting a counter.
            if (SubscriptionPolicy.IsUnlimitedChat(user.SubscriptionTier))
                return new ChatQuotaResult(Allowed: true, Unlimited: true, Limit: limit, Used: 0, Remaining: int.MaxValue);

            // Roll the daily window over (new UTC day → counter resets to 0).
            var today = DateTime.UtcNow.Date;
            var used = user.ChatUsageDate?.Date == today ? user.ChatMessagesToday : 0;

            if (used >= limit)
                return new ChatQuotaResult(Allowed: false, Unlimited: false, Limit: limit, Used: used, Remaining: 0);

            user.ChatMessagesToday = used + 1;
            user.ChatUsageDate = today;
            await _userManager.UpdateAsync(user);

            var remaining = Math.Max(0, limit - user.ChatMessagesToday);
            return new ChatQuotaResult(Allowed: true, Unlimited: false, Limit: limit, Used: user.ChatMessagesToday, Remaining: remaining);
        }
    }
}
