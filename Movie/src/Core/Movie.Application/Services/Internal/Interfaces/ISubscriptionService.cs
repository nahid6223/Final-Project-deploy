using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Movie.Application.Dtos.Subscription;
using Movie.Domain.Enums;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface ISubscriptionService
    {
        /// <summary>The paid plans with their live Stripe prices (for the Pricing page).</summary>
        Task<List<SubscriptionPlanDto>> GetPlansAsync();

        /// <summary>Create/reuse a Stripe customer and start a Checkout Session for the given tier
        /// and billing interval; returns the URL.</summary>
        Task<string> CreateCheckoutSessionAsync(Guid userId, SubscriptionTier tier, BillingInterval interval, string frontendBaseUrl);

        /// <summary>Open a Stripe Billing Portal session for managing/cancelling; returns the URL.</summary>
        Task<string> CreatePortalSessionAsync(Guid userId, string frontendBaseUrl);

        /// <summary>The current user's tier + expiry.</summary>
        Task<SubscriptionStatusDto> GetStatusAsync(Guid userId);

        /// <summary>Verify the Stripe signature and apply the event (checkout/updated/deleted).</summary>
        Task HandleWebhookAsync(string json, string stripeSignature);
    }
}
