using System;
using Movie.Domain.Enums;
using Movie.Domain.Models.Identity;

namespace Movie.Application.Settings
{
    /// <summary>
    /// Single source of truth for tier-based perks (Pro Plus store discount, AI chat limits,
    /// the exclusive profile frame). Kept in one place so the server enforces exactly what the
    /// UI advertises — never trust a client-supplied discount or limit.
    /// </summary>
    public static class SubscriptionPolicy
    {
        /// <summary>Percentage discount Pro Plus gets on every Store (token) purchase.</summary>
        public const int ProPlusStoreDiscountPercent = 15;

        /// <summary>Daily AI-assistant message allowances. Pro Plus is unlimited.</summary>
        public const int StandardDailyChatLimit = 15;
        public const int ProDailyChatLimit = 50;

        /// <summary>Name (and CSS-ring key) of the exclusive Pro Plus profile frame.</summary>
        public const string ProPlusFrameName = "Platinum Aura";
        public const string ProPlusFrameDescription = "An exclusive platinum aura, granted only to Pro Plus members.";

        /// <summary>
        /// Whether the user currently has an ACTIVE Pro Plus plan. Mirrors the "active" rule used
        /// by GetStatusAsync (tier is authoritative from Stripe webhooks; expiry is a safety net).
        /// </summary>
        public static bool IsProPlusActive(AppUser user) =>
            user.SubscriptionTier == SubscriptionTier.ProPlus
            && (user.SubscriptionExpiresAt == null || user.SubscriptionExpiresAt > DateTime.UtcNow);

        /// <summary>The store discount percent that applies to this user (0 unless active Pro Plus).</summary>
        public static int StoreDiscountPercentFor(AppUser user) =>
            IsProPlusActive(user) ? ProPlusStoreDiscountPercent : 0;

        /// <summary>Apply an integer percentage discount to a token price (rounded to nearest token, min 0).</summary>
        public static int ApplyDiscount(int price, int percent)
        {
            if (percent <= 0 || price <= 0) return Math.Max(0, price);
            var discounted = (int)Math.Round(price * (100 - percent) / 100.0, MidpointRounding.AwayFromZero);
            return Math.Max(0, discounted);
        }

        /// <summary>The final token price this user pays for a given list price.</summary>
        public static int EffectiveStorePrice(AppUser user, int listPrice) =>
            ApplyDiscount(listPrice, StoreDiscountPercentFor(user));

        /// <summary>
        /// Daily AI-assistant message limit for a tier. Pro Plus is unlimited, represented as
        /// <see cref="int.MaxValue"/> so callers can treat "no practical cap" uniformly.
        /// </summary>
        public static int DailyChatLimit(SubscriptionTier tier) => tier switch
        {
            SubscriptionTier.ProPlus => int.MaxValue,
            SubscriptionTier.Pro => ProDailyChatLimit,
            _ => StandardDailyChatLimit,
        };

        /// <summary>True when the tier has no practical daily chat cap (Pro Plus).</summary>
        public static bool IsUnlimitedChat(SubscriptionTier tier) => DailyChatLimit(tier) == int.MaxValue;
    }
}
