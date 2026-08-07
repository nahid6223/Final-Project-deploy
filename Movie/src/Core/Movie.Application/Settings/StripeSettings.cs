namespace Movie.Application.Settings
{
    /// <summary>Bound from the "Stripe" configuration section. Values live in
    /// appsettings.Development.json (test keys, gitignored) — never hardcoded.</summary>
    public sealed class StripeSettings
    {
        public string SecretKey { get; init; } = string.Empty;
        public string PublishableKey { get; init; } = string.Empty;
        public string WebhookSecret { get; init; } = string.Empty;

        // One Stripe Price per tier × billing interval. Monthly is the original price; Annual
        // is the 20%-off yearly price. Names are explicit so config maps unambiguously.
        public string ProMonthlyPriceId { get; init; } = string.Empty;
        public string ProAnnualPriceId { get; init; } = string.Empty;
        public string ProPlusMonthlyPriceId { get; init; } = string.Empty;
        public string ProPlusAnnualPriceId { get; init; } = string.Empty;
    }
}
