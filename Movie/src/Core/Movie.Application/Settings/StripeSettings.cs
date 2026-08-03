namespace Movie.Application.Settings
{
    /// <summary>Bound from the "Stripe" configuration section. Values live in
    /// appsettings.Development.json (test keys, gitignored) — never hardcoded.</summary>
    public sealed class StripeSettings
    {
        public string SecretKey { get; init; } = string.Empty;
        public string PublishableKey { get; init; } = string.Empty;
        public string WebhookSecret { get; init; } = string.Empty;
        public string ProPriceId { get; init; } = string.Empty;
        public string ProPlusPriceId { get; init; } = string.Empty;
    }
}
