namespace Movie.Domain.Enums
{
    /// <summary>A user's paid plan. Standard is the free default; Pro/ProPlus are
    /// Stripe-billed and lift the group/list limits.</summary>
    public enum SubscriptionTier
    {
        Standard = 0,
        Pro = 1,
        ProPlus = 2
    }
}
