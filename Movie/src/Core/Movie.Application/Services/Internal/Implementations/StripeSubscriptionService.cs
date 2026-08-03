using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Movie.Application.Dtos.Subscription;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Application.Settings;
using Movie.Domain.Enums;
using Movie.Domain.Models.Identity;
using Stripe;
using Stripe.Checkout;

namespace Movie.Application.Services.Internal.Implementations
{
    /// <summary>Stripe-backed subscription flows. All Stripe keys come from
    /// <see cref="StripeSettings"/> (config) — nothing is hardcoded.</summary>
    public class StripeSubscriptionService : ISubscriptionService
    {
        private readonly UserManager<AppUser> _userManager;
        private readonly StripeSettings _settings;
        private readonly StripeClient _client;

        public StripeSubscriptionService(UserManager<AppUser> userManager, IOptions<StripeSettings> options)
        {
            _userManager = userManager;
            _settings = options.Value;
            _client = new StripeClient(_settings.SecretKey);
        }

        public async Task<string> CreateCheckoutSessionAsync(Guid userId, SubscriptionTier tier, string frontendBaseUrl)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString())
                ?? throw new KeyNotFoundException("İstifadəçi tapılmadı.");

            var priceId = tier == SubscriptionTier.ProPlus ? _settings.ProPlusPriceId : _settings.ProPriceId;
            if (string.IsNullOrWhiteSpace(priceId))
                throw new InvalidOperationException("Stripe qiymət konfiqurasiyası tapılmadı.");

            // Reuse the user's Stripe customer, or create one on first checkout.
            if (string.IsNullOrEmpty(user.StripeCustomerId))
            {
                var customer = await new CustomerService(_client).CreateAsync(new CustomerCreateOptions
                {
                    Email = user.Email,
                    Name = user.UserName,
                    Metadata = new Dictionary<string, string> { ["userId"] = user.Id.ToString() },
                });
                user.StripeCustomerId = customer.Id;
                await _userManager.UpdateAsync(user);
            }

            var baseUrl = frontendBaseUrl.TrimEnd('/');
            var session = await new SessionService(_client).CreateAsync(new SessionCreateOptions
            {
                Mode = "subscription",
                Customer = user.StripeCustomerId,
                // client_reference_id is the most reliable way to map the webhook back to our user.
                ClientReferenceId = user.Id.ToString(),
                LineItems = new List<SessionLineItemOptions>
                {
                    new() { Price = priceId, Quantity = 1 },
                },
                SuccessUrl = $"{baseUrl}/settings?subscription=success",
                CancelUrl = $"{baseUrl}/pricing?subscription=cancelled",
            });

            return session.Url;
        }

        public async Task<string> CreatePortalSessionAsync(Guid userId, string frontendBaseUrl)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString())
                ?? throw new KeyNotFoundException("İstifadəçi tapılmadı.");
            if (string.IsNullOrEmpty(user.StripeCustomerId))
                throw new InvalidOperationException("İdarə ediləcək aktiv abunəlik yoxdur.");

            var session = await new Stripe.BillingPortal.SessionService(_client).CreateAsync(
                new Stripe.BillingPortal.SessionCreateOptions
                {
                    Customer = user.StripeCustomerId,
                    ReturnUrl = $"{frontendBaseUrl.TrimEnd('/')}/settings",
                });

            return session.Url;
        }

        public async Task<SubscriptionStatusDto> GetStatusAsync(Guid userId)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString())
                ?? throw new KeyNotFoundException("İstifadəçi tapılmadı.");

            var active = user.SubscriptionTier != SubscriptionTier.Standard
                && (user.SubscriptionExpiresAt == null || user.SubscriptionExpiresAt > DateTime.UtcNow);

            return new SubscriptionStatusDto(
                user.SubscriptionTier,
                user.SubscriptionTier.ToString(),
                user.SubscriptionExpiresAt,
                active);
        }

        public async Task<List<SubscriptionPlanDto>> GetPlansAsync()
        {
            var plans = new List<SubscriptionPlanDto>();
            var priceService = new PriceService(_client);

            var wanted = new[]
            {
                (SubscriptionTier.Pro, _settings.ProPriceId),
                (SubscriptionTier.ProPlus, _settings.ProPlusPriceId),
            };

            foreach (var (tier, priceId) in wanted)
            {
                if (string.IsNullOrWhiteSpace(priceId)) continue;
                try
                {
                    var price = await priceService.GetAsync(priceId);
                    plans.Add(new SubscriptionPlanDto(
                        tier,
                        tier.ToString(),
                        price.Id,
                        price.UnitAmount ?? 0,
                        price.Currency ?? "usd",
                        price.Recurring?.Interval ?? "month"));
                }
                catch (StripeException)
                {
                    // Can't reach/resolve this price — skip it; the client falls back to defaults.
                }
            }

            return plans;
        }

        public async Task HandleWebhookAsync(string json, string stripeSignature)
        {
            // Throws StripeException on a bad/forged signature — the controller returns 400.
            // throwOnApiVersionMismatch:false so a difference between the account's API
            // version and the SDK's doesn't reject otherwise-valid events.
            var stripeEvent = EventUtility.ConstructEvent(
                json, stripeSignature, _settings.WebhookSecret, throwOnApiVersionMismatch: false);

            switch (stripeEvent.Type)
            {
                case EventTypes.CheckoutSessionCompleted:
                {
                    var session = (Session)stripeEvent.Data.Object;
                    // Prefer client_reference_id (the userId we set at session creation).
                    AppUser? user = null;
                    if (Guid.TryParse(session.ClientReferenceId, out var uid))
                        user = await _userManager.FindByIdAsync(uid.ToString());
                    user ??= await FindByCustomerAsync(session.CustomerId);
                    if (user == null) break;

                    if (string.IsNullOrEmpty(user.StripeCustomerId))
                        user.StripeCustomerId = session.CustomerId;

                    if (!string.IsNullOrEmpty(session.SubscriptionId))
                    {
                        var sub = await new SubscriptionService(_client).GetAsync(session.SubscriptionId);
                        await ApplySubscriptionAsync(user, sub);
                    }
                    else
                    {
                        await _userManager.UpdateAsync(user);
                    }
                    break;
                }

                case EventTypes.CustomerSubscriptionUpdated:
                {
                    var sub = (Subscription)stripeEvent.Data.Object;
                    var user = await FindByCustomerAsync(sub.CustomerId);
                    if (user != null) await ApplySubscriptionAsync(user, sub);
                    break;
                }

                case EventTypes.CustomerSubscriptionDeleted:
                {
                    var sub = (Subscription)stripeEvent.Data.Object;
                    var user = await FindByCustomerAsync(sub.CustomerId);
                    if (user != null)
                    {
                        user.SubscriptionTier = SubscriptionTier.Standard;
                        user.StripeSubscriptionId = null;
                        user.SubscriptionExpiresAt = null;
                        user.UpdatedAt = DateTime.UtcNow;
                        await _userManager.UpdateAsync(user);
                    }
                    break;
                }
            }
        }

        /* ------------------------------- helpers ------------------------------- */

        private Task<AppUser?> FindByCustomerAsync(string? customerId)
        {
            if (string.IsNullOrEmpty(customerId)) return Task.FromResult<AppUser?>(null);
            return _userManager.Users.FirstOrDefaultAsync(u => u.StripeCustomerId == customerId);
        }

        private async Task ApplySubscriptionAsync(AppUser user, Subscription sub)
        {
            var priceId = sub.Items?.Data?.FirstOrDefault()?.Price?.Id;
            user.SubscriptionTier = TierFromPriceId(priceId);
            user.StripeSubscriptionId = sub.Id;
            user.SubscriptionExpiresAt = sub.CurrentPeriodEnd;
            user.UpdatedAt = DateTime.UtcNow;
            await _userManager.UpdateAsync(user);
        }

        private SubscriptionTier TierFromPriceId(string? priceId)
        {
            if (!string.IsNullOrEmpty(priceId))
            {
                if (priceId == _settings.ProPlusPriceId) return SubscriptionTier.ProPlus;
                if (priceId == _settings.ProPriceId) return SubscriptionTier.Pro;
            }
            return SubscriptionTier.Standard;
        }
    }
}
