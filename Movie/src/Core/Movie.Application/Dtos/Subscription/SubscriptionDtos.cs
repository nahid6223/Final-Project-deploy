using System;
using Movie.Domain.Enums;

namespace Movie.Application.Dtos.Subscription
{
    /// <summary>Body for create-checkout-session: which paid tier + billing interval to buy.
    /// Interval is optional and defaults to monthly for backward compatibility.</summary>
    public record CreateCheckoutSessionRequest(string Tier, string? Interval = "monthly"); // Tier: "Pro"|"ProPlus"; Interval: "monthly"|"annual"

    /// <summary>A redirect URL (Checkout or Billing Portal) for the browser to follow.</summary>
    public record CheckoutUrlDto(string Url);

    /// <summary>The current user's subscription state. Interval is the Stripe recurring
    /// interval of the active plan ("month"/"year"), or null for the free Standard tier.</summary>
    public record SubscriptionStatusDto(
        SubscriptionTier Tier,
        string TierName,
        DateTime? ExpiresAt,
        bool IsActive,
        string? Interval,
        int StoreDiscountPercent  // token-store discount this tier grants (0 unless active Pro Plus)
    );

    /// <summary>A purchasable plan with its live Stripe price (amount is in the currency's
    /// minor unit, e.g. cents). Fetched from the Stripe Price objects in config.</summary>
    public record SubscriptionPlanDto(
        SubscriptionTier Tier,
        string TierName,
        string PriceId,
        long UnitAmount,   // cents
        string Currency,   // e.g. "usd"
        string Interval    // e.g. "month"
    );
}
