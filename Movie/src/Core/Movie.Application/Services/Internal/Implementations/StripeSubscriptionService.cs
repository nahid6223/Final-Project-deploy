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
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Billing;
using Movie.Domain.Models.Identity;
using Newtonsoft.Json.Linq;
using Stripe;
using Stripe.Checkout;

namespace Movie.Application.Services.Internal.Implementations
{
    /// <summary>Stripe-backed subscription flows. All Stripe keys come from
    /// <see cref="StripeSettings"/> (config) — nothing is hardcoded.</summary>
    public class StripeSubscriptionService : ISubscriptionService
    {
        private readonly UserManager<AppUser> _userManager;
        private readonly IPaymentRepository _paymentRepository;
        private readonly IUserInventoryService _inventoryService;
        private readonly IQuestService _questService;
        private readonly StripeSettings _settings;
        private readonly StripeClient _client;

        public StripeSubscriptionService(
            UserManager<AppUser> userManager,
            IPaymentRepository paymentRepository,
            IUserInventoryService inventoryService,
            IQuestService questService,
            IOptions<StripeSettings> options)
        {
            _userManager = userManager;
            _paymentRepository = paymentRepository;
            _inventoryService = inventoryService;
            _questService = questService;
            _settings = options.Value;
            _client = new StripeClient(_settings.SecretKey);
        }

        public async Task<string> CreateCheckoutSessionAsync(Guid userId, SubscriptionTier tier, BillingInterval interval, string frontendBaseUrl)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString())
                ?? throw new KeyNotFoundException("İstifadəçi tapılmadı.");

            // Guard: an already-subscribed user must not open a second Checkout — that would create
            // a parallel Stripe subscription (double billing) the app can't track (it stores a single
            // subscription per user). Plan changes/cancellation go through the billing portal instead.
            if (await HasActiveSubscriptionAsync(user))
                throw new InvalidOperationException(
                    "You already have an active subscription — manage or cancel it from the billing portal before subscribing again.");

            var priceId = ResolvePriceId(tier, interval);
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
                active,
                user.SubscriptionTier == SubscriptionTier.Standard ? null : user.SubscriptionInterval,
                Movie.Application.Settings.SubscriptionPolicy.StoreDiscountPercentFor(user));
        }

        public async Task<List<SubscriptionPlanDto>> GetPlansAsync()
        {
            var plans = new List<SubscriptionPlanDto>();
            var priceService = new PriceService(_client);

            // Both intervals for each paid tier — the Pricing page shows monthly vs annual live.
            var wanted = new[]
            {
                (SubscriptionTier.Pro, _settings.ProMonthlyPriceId),
                (SubscriptionTier.Pro, _settings.ProAnnualPriceId),
                (SubscriptionTier.ProPlus, _settings.ProPlusMonthlyPriceId),
                (SubscriptionTier.ProPlus, _settings.ProPlusAnnualPriceId),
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

                    // Checkout completing is the purchase event — stamp it (distinct from the renewal
                    // date in SubscriptionExpiresAt) so admin "subscriptions purchased today" is exact.
                    user.SubscriptionStartedAt = DateTime.UtcNow;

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

                case EventTypes.InvoicePaymentSucceeded:
                {
                    // Fires for both the first charge (at checkout) and every recurring renewal —
                    // the real source of revenue/MRR data. Idempotent (dedup on the invoice id).
                    // Parse the invoice straight from the raw event payload: event-sourced entities
                    // carry no RawJObject (see ResolvePeriodEndAsync), and reading the JSON directly
                    // keeps us immune to Stripe SDK/API-version property drift.
                    if (JObject.Parse(json)["data"]?["object"] is JObject invoice)
                        await RecordInvoicePaymentAsync(invoice);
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
                        user.SubscriptionInterval = null;
                        user.UpdatedAt = DateTime.UtcNow;
                        await _userManager.UpdateAsync(user);
                        // Cancelled → no longer Pro Plus: revoke the exclusive frame.
                        await _inventoryService.ReconcileSubscriptionFrameAsync(user.Id, SubscriptionTier.Standard);
                    }
                    break;
                }
            }
        }

        /* ------------------------------- helpers ------------------------------- */

        /// <summary>
        /// Records a successful Stripe invoice (raw JSON) as a <see cref="Payment"/> row. Idempotent:
        /// skips if the invoice id was already recorded (webhook retries), with the unique DB index as a
        /// backstop. Reads everything from the raw JObject so it survives Stripe SDK/API-version property
        /// drift (mirrors the period-end handling above).
        /// </summary>
        private async Task RecordInvoicePaymentAsync(JObject invoice)
        {
            var invoiceId = invoice["id"]?.Value<string>();
            if (string.IsNullOrEmpty(invoiceId)) return;

            // Idempotency: don't double-record a retried invoice.
            if (await _paymentRepository.AnyAsync(p => p.StripeInvoiceId == invoiceId))
                return;

            var user = await FindByCustomerAsync(ReadId(invoice["customer"]));
            if (user == null) return;

            var line = invoice["lines"]?["data"]?.FirstOrDefault();
            var priceId = line?["price"]?["id"]?.Value<string>()
                          ?? line?["pricing"]?["price_details"]?["price"]?.Value<string>();
            var interval = line?["price"]?["recurring"]?["interval"]?.Value<string>();

            var paidUnix = invoice["status_transitions"]?["paid_at"]?.Value<long?>()
                           ?? invoice["created"]?.Value<long?>();
            var paidAt = paidUnix is long secs && secs > 0
                ? DateTimeOffset.FromUnixTimeSeconds(secs).UtcDateTime
                : DateTime.UtcNow;

            var payment = new Payment
            {
                AppUserId = user.Id,
                Amount = invoice["amount_paid"]?.Value<long?>() ?? 0,
                Currency = invoice["currency"]?.Value<string>() ?? "usd",
                Tier = TierFromPriceId(priceId),
                BillingInterval = interval,
                StripeInvoiceId = invoiceId,
                StripePaymentIntentId = ReadId(invoice["payment_intent"]),
                PaidAt = paidAt,
            };

            try
            {
                await _paymentRepository.AddAsync(payment);
                await _paymentRepository.SaveChangesAsync();
            }
            catch (DbUpdateException)
            {
                // Lost a race with a concurrent retry — the unique StripeInvoiceId index rejected the
                // duplicate. Exactly the idempotency outcome we want, so swallow it.
            }
        }

        // A Stripe id field may be a bare string ("cus_123") or an expanded object ({ "id": "cus_123", ... }).
        private static string? ReadId(JToken? token) => token?.Type switch
        {
            JTokenType.String => token.Value<string>(),
            JTokenType.Object => token["id"]?.Value<string>(),
            _ => null,
        };

        private Task<AppUser?> FindByCustomerAsync(string? customerId)
        {
            if (string.IsNullOrEmpty(customerId)) return Task.FromResult<AppUser?>(null);
            return _userManager.Users.FirstOrDefaultAsync(u => u.StripeCustomerId == customerId);
        }

        /// <summary>Whether the user currently has a live paid subscription. Uses the local DB as a
        /// fast signal, then an authoritative live Stripe lookup by customer id (which also covers a
        /// stale/epoch DB row). "Live" = a non-terminal Stripe status (active/trialing/past_due/unpaid).</summary>
        private async Task<bool> HasActiveSubscriptionAsync(AppUser user)
        {
            if (user.SubscriptionTier != SubscriptionTier.Standard
                && (user.SubscriptionExpiresAt == null || user.SubscriptionExpiresAt > DateTime.UtcNow))
                return true;

            if (string.IsNullOrEmpty(user.StripeCustomerId)) return false;

            try
            {
                var subs = await new SubscriptionService(_client).ListAsync(new SubscriptionListOptions
                {
                    Customer = user.StripeCustomerId,
                    Status = "all",
                    Limit = 20,
                });
                return subs.Data.Any(s => s.Status is "active" or "trialing" or "past_due" or "unpaid");
            }
            catch (StripeException)
            {
                // Stripe unreachable — fall back to the DB signal already evaluated above.
                return false;
            }
        }

        private async Task ApplySubscriptionAsync(AppUser user, Subscription sub)
        {
            var price = sub.Items?.Data?.FirstOrDefault()?.Price;
            user.SubscriptionTier = TierFromPriceId(price?.Id);
            // Backstop for the purchase timestamp: normally stamped by checkout.session.completed, but
            // that event isn't always delivered (webhook event-selection gaps) while this path — reached
            // from both checkout and customer.subscription.updated — is. Set it only when still unset so
            // renewals/plan-changes don't reset the original purchase date.
            user.SubscriptionStartedAt ??= DateTime.UtcNow;
            user.StripeSubscriptionId = sub.Id;
            user.SubscriptionExpiresAt = await ResolvePeriodEndAsync(sub);
            // Record which cadence was purchased ("month"/"year") straight from the Stripe price.
            user.SubscriptionInterval = price?.Recurring?.Interval;
            user.UpdatedAt = DateTime.UtcNow;
            await _userManager.UpdateAsync(user);

            // Keep the exclusive Pro Plus frame in sync with the (possibly changed) tier — grants it
            // on upgrade to Pro Plus, revokes it on a downgrade to Pro/Standard.
            await _inventoryService.ReconcileSubscriptionFrameAsync(user.Id, user.SubscriptionTier);

            // Award the one-time "Become Pro" / "Become Pro Plus" achievements for the tier just reached.
            await GrantSubscriptionAchievementsAsync(user.Id, user.SubscriptionTier);
        }

        /// <summary>
        /// Marks the one-time subscription achievements completed (awaiting manual claim) for the tier the
        /// user just reached. Reached via checkout.session.completed and portal plan-changes (both call
        /// <see cref="ApplySubscriptionAsync"/>). Pro Plus subsumes Pro, so reaching Pro Plus completes
        /// both. Idempotent — the quest service no-ops once an achievement is already completed — and it
        /// never revokes: a later downgrade/cancel leaves earned achievements intact.
        /// </summary>
        private async Task GrantSubscriptionAchievementsAsync(Guid userId, SubscriptionTier tier)
        {
            if (tier is SubscriptionTier.Pro or SubscriptionTier.ProPlus)
                await _questService.EvaluateAsync(userId, QuestTriggerType.BecamePro);
            if (tier == SubscriptionTier.ProPlus)
                await _questService.EvaluateAsync(userId, QuestTriggerType.BecameProPlus);
        }

        /// <summary>
        /// The subscription's renewal date. Newer Stripe API versions ("flexible" billing) moved
        /// current_period_end from the subscription root onto the subscription item, which this SDK
        /// version (Stripe.net 47) doesn't surface as a typed property — so we read it from the raw
        /// JSON. Event-sourced subscriptions carry no RawJObject, so we re-fetch as a fallback.
        /// </summary>
        private async Task<DateTime?> ResolvePeriodEndAsync(Subscription sub)
        {
            var end = PeriodEndFromRaw(sub.RawJObject);
            if (end != null) return end;

            try
            {
                var fresh = await new SubscriptionService(_client).GetAsync(sub.Id);
                return PeriodEndFromRaw(fresh.RawJObject);
            }
            catch (StripeException)
            {
                return null;
            }
        }

        /// <summary>Pull current_period_end (unix seconds) from a raw subscription JObject — from the
        /// first item (flexible billing) or the subscription root (legacy) — as UTC.</summary>
        private static DateTime? PeriodEndFromRaw(JObject? raw)
        {
            var unix = raw?["items"]?["data"]?.FirstOrDefault()?["current_period_end"]?.Value<long?>()
                       ?? raw?["current_period_end"]?.Value<long?>();
            return unix is long secs && secs > 0 ? DateTimeOffset.FromUnixTimeSeconds(secs).UtcDateTime : null;
        }

        /// <summary>The Stripe Price for a tier + interval. Throws if the tier isn't a paid one.</summary>
        private string ResolvePriceId(SubscriptionTier tier, BillingInterval interval) => (tier, interval) switch
        {
            (SubscriptionTier.Pro, BillingInterval.Monthly) => _settings.ProMonthlyPriceId,
            (SubscriptionTier.Pro, BillingInterval.Annual) => _settings.ProAnnualPriceId,
            (SubscriptionTier.ProPlus, BillingInterval.Monthly) => _settings.ProPlusMonthlyPriceId,
            (SubscriptionTier.ProPlus, BillingInterval.Annual) => _settings.ProPlusAnnualPriceId,
            _ => throw new InvalidOperationException("Yalnız Pro və ya ProPlus abunə oluna bilər."),
        };

        // Maps any of the four configured Price IDs (monthly OR annual) back to its tier, so an
        // annual purchase is recognised exactly like a monthly one.
        private SubscriptionTier TierFromPriceId(string? priceId)
        {
            if (!string.IsNullOrEmpty(priceId))
            {
                if (priceId == _settings.ProPlusMonthlyPriceId || priceId == _settings.ProPlusAnnualPriceId)
                    return SubscriptionTier.ProPlus;
                if (priceId == _settings.ProMonthlyPriceId || priceId == _settings.ProAnnualPriceId)
                    return SubscriptionTier.Pro;
            }
            return SubscriptionTier.Standard;
        }
    }
}
