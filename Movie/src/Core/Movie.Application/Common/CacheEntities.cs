namespace Movie.Application.Common
{
    /// <summary>
    /// Stable entity-type keys used to namespace cached listings and their version counters.
    /// Keep these in sync with the write paths that call <c>ICacheService.BumpVersionAsync</c>.
    /// </summary>
    public static class CacheEntities
    {
        public const string Films = "films";
        public const string Series = "series";
        public const string Actors = "actors";
        public const string Countries = "countries";

        /// <summary>Admin dashboard analytics. Never version-bumped — the short (5-min) TTL on
        /// each cached aggregate drives freshness (dashboards don't need to be real-time).</summary>
        public const string Dashboard = "dashboard";
    }
}
