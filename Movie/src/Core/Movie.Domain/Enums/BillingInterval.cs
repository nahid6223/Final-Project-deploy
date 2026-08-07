namespace Movie.Domain.Enums
{
    /// <summary>Billing cadence for a paid subscription. Maps to a Stripe recurring interval
    /// (Monthly → "month", Annual → "year") and selects the tier's monthly vs annual Price.</summary>
    public enum BillingInterval
    {
        Monthly = 0,
        Annual = 1,
    }
}
