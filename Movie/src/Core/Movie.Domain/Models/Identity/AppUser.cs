using Microsoft.AspNetCore.Identity;
using Movie.Domain.Enums;
using Movie.Domain.Models.Common;
using Movie.Domain.Models.Social;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Identity
{

    public class AppUser : IdentityUser<Guid>
    {
        public string? ProfilePictureUrl { get; set; }
        public string? Bio { get; set; }

        public int Points { get; set; } = 0;
        public int Tokens { get; set; } = 0;
        public int CurrentStreak { get; set; } = 0;
        public int LongestStreak { get; set; } = 0;
        public DateTime? LastWatchDate { get; set; }
        public bool HasStreakFreeze { get; set; } = false;
        public string? EmailVerificationCode { get; set; }
        public DateTime? EmailVerificationCodeExpiry { get; set; }
        public string? PasswordResetCode { get; set; }
        public DateTime? PasswordResetCodeExpiry { get; set; }
        public string? PendingEmail { get; set; }
        public string? EmailChangeCode { get; set; }
        public DateTime? EmailChangeCodeExpiry { get; set; }
        public bool NotifyStreakReminder { get; set; } = true;
        public bool NotifyStreakLost { get; set; } = true;
        public bool NotifyGroupPost { get; set; } = true;
        public bool NotifyGroupComment { get; set; } = true;
        public bool NotifyDuelResult { get; set; } = true;
        public bool NotifyWeeklyMovieResult { get; set; } = true;
        public bool NotifyCountryUnlocked { get; set; } = true;
        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        public bool IsDeleted { get; set; } = false;

        /// <summary>Stamped (UTC) on every successful password login. Used for "logins today"
        /// admin metrics. Null until the user has logged in at least once since this shipped.</summary>
        public DateTime? LastLoginAt { get; set; }

        /// <summary>When true, non-owners can't view this profile or its stats/completed/reviews.</summary>
        public bool IsPrivate { get; set; } = false;

        /* ------------------------------ Subscription (Stripe) ------------------------------ */
        public SubscriptionTier SubscriptionTier { get; set; } = SubscriptionTier.Standard;
        public string? StripeCustomerId { get; set; }
        public string? StripeSubscriptionId { get; set; }
        public DateTime? SubscriptionExpiresAt { get; set; }

        /// <summary>Billing cadence of the active paid subscription — the Stripe recurring
        /// interval ("month" or "year"), populated from the webhook. Null while on Standard.</summary>
        public string? SubscriptionInterval { get; set; }

        /// <summary>Stamped (UTC) when a paid subscription is first activated via Stripe checkout
        /// (the CheckoutSessionCompleted webhook). Used for "subscriptions purchased today" admin
        /// metrics. Distinct from SubscriptionExpiresAt (the renewal date). Null for users who have
        /// never purchased.</summary>
        public DateTime? SubscriptionStartedAt { get; set; }

        /* ------------------------------ AI assistant usage ------------------------------ */
        /// <summary>Number of AI-assistant messages sent on <see cref="ChatUsageDate"/> (resets daily).
        /// Enforces the per-tier daily limit; Pro Plus is unlimited and never blocked.</summary>
        public int ChatMessagesToday { get; set; } = 0;

        /// <summary>UTC date the <see cref="ChatMessagesToday"/> counter applies to. Null until the
        /// user's first assistant message; a new UTC day resets the counter.</summary>
        public DateTime? ChatUsageDate { get; set; }

        public ICollection<Notification> Notifications { get; set; } = new List<Notification>();
    }

}
