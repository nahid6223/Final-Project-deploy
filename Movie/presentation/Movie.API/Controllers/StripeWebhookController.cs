using System.IO;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Movie.Application.Services.Internal.Interfaces;
using Stripe;

namespace Movie.API.Controllers
{
    [ApiController]
    [Route("api/webhooks")]
    public class StripeWebhookController : ControllerBase
    {
        private readonly ISubscriptionService _subscriptions;

        public StripeWebhookController(ISubscriptionService subscriptions)
        {
            _subscriptions = subscriptions;
        }

        // Stripe calls this directly (no JWT). Authenticity is enforced by verifying the
        // Stripe-Signature header against the webhook secret inside the service.
        [HttpPost("stripe")]
        [AllowAnonymous]
        public async Task<IActionResult> Stripe()
        {
            using var reader = new StreamReader(Request.Body);
            var json = await reader.ReadToEndAsync();
            var signature = Request.Headers["Stripe-Signature"];

            try
            {
                await _subscriptions.HandleWebhookAsync(json, signature!);
                return Ok();
            }
            catch (StripeException)
            {
                // Bad/forged signature (or malformed payload) — reject.
                return BadRequest();
            }
        }
    }
}
