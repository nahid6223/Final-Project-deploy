using System;
using Movie.Domain.Enums;
using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;

namespace Movie.Domain.Models.Billing
{
    /// <summary>
    /// A single successful Stripe payment (initial or recurring), recorded from the
    /// <c>invoice.payment_succeeded</c> webhook. This is the source of truth for revenue/MRR —
    /// only populated going forward (no historical backfill exists). <see cref="StripeInvoiceId"/>
    /// is unique so webhook retries can't create duplicates.
    /// </summary>
    public class Payment : BaseEntity
    {
        public Guid AppUserId { get; set; }
        public AppUser? AppUser { get; set; }

        /// <summary>Amount charged in the currency's smallest unit (e.g. cents), straight from Stripe.</summary>
        public long Amount { get; set; }
        public string Currency { get; set; } = "usd";

        /// <summary>Tier this payment was for, resolved from the invoice's price.</summary>
        public SubscriptionTier Tier { get; set; }

        /// <summary>Stripe recurring interval — "month" or "year" — used to normalise annual → monthly for MRR.</summary>
        public string? BillingInterval { get; set; }

        /// <summary>Stripe invoice id — the idempotency/dedup key (unique).</summary>
        public string StripeInvoiceId { get; set; } = null!;
        public string? StripePaymentIntentId { get; set; }

        /// <summary>When Stripe actually charged the payment (distinct from <see cref="BaseEntity.CreatedAt"/>,
        /// which the DbContext stamps when we record the row). Drives the daily revenue trend.</summary>
        public DateTime PaidAt { get; set; }
    }
}
