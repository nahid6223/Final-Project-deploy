using System;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Dtos.Subscription;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;

namespace Movie.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class SubscriptionsController : ControllerBase
    {
        private readonly ISubscriptionService _subscriptions;

        public SubscriptionsController(ISubscriptionService subscriptions)
        {
            _subscriptions = subscriptions;
        }

        private Guid GetUserId() => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        // Where Checkout/Portal should redirect back to — the calling frontend's origin.
        private string FrontendBaseUrl()
        {
            var origin = Request.Headers["Origin"].FirstOrDefault();
            if (!string.IsNullOrEmpty(origin)) return origin;

            var referer = Request.Headers["Referer"].FirstOrDefault();
            if (!string.IsNullOrEmpty(referer) && Uri.TryCreate(referer, UriKind.Absolute, out var u))
                return $"{u.Scheme}://{u.Authority}";

            return "http://localhost:5173";
        }

        [HttpPost("create-checkout-session")]
        public async Task<IActionResult> CreateCheckoutSession([FromBody] CreateCheckoutSessionRequest body)
        {
            if (!Enum.TryParse<SubscriptionTier>(body.Tier, ignoreCase: true, out var tier)
                || tier == SubscriptionTier.Standard)
                return BadRequest("Yalnız Pro və ya ProPlus seçilə bilər.");

            // Interval is optional; accepts "annual"/"yearly"/"year" for annual, anything else = monthly.
            var interval = (body.Interval ?? string.Empty).Trim().ToLowerInvariant() is "annual" or "annually" or "yearly" or "year"
                ? BillingInterval.Annual
                : BillingInterval.Monthly;

            var url = await _subscriptions.CreateCheckoutSessionAsync(GetUserId(), tier, interval, FrontendBaseUrl());
            return Ok(new CheckoutUrlDto(url));
        }

        [HttpPost("create-portal-session")]
        public async Task<IActionResult> CreatePortalSession()
        {
            var url = await _subscriptions.CreatePortalSessionAsync(GetUserId(), FrontendBaseUrl());
            return Ok(new CheckoutUrlDto(url));
        }

        // Public — the Pricing page shows live prices to signed-out visitors too.
        [HttpGet("plans")]
        [AllowAnonymous]
        public async Task<IActionResult> Plans()
            => Ok(await _subscriptions.GetPlansAsync());

        [HttpGet("me")]
        public async Task<IActionResult> Me()
            => Ok(await _subscriptions.GetStatusAsync(GetUserId()));
    }
}
