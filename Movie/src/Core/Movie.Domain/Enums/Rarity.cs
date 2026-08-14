namespace Movie.Domain.Enums
{
    /// <summary>
    /// Cosmetic rarity tier of a <see cref="Movie.Domain.Models.Store.StoreItem"/>, shown as a pill
    /// badge on store cards. Ascending prestige. Admin-set; independent of price.
    /// </summary>
    public enum Rarity
    {
        Common = 0,
        Rare = 1,
        Epic = 2,
        Legendary = 3
    }
}
