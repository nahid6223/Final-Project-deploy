using System;

namespace Movie.Application.Dtos.Admin
{
    /// <summary>Top-row KPI summary for the admin dashboard.</summary>
    public record DashboardStatsDto(
        int TotalUsers,
        int TotalFilms,
        int TotalSeries,
        int PaidSubscribers,      // Pro + Pro Plus
        int ProSubscribers,
        int ProPlusSubscribers,
        int NewUsersToday,
        int NewUsersThisWeek);

    /// <summary>One day's new-signup count (UTC date) for the user-growth line chart.</summary>
    public record UserGrowthPointDto(DateTime Date, int Count);

    /// <summary>User counts by subscription tier for the distribution donut.</summary>
    public record SubscriptionDistributionDto(int Standard, int Pro, int ProPlus);

    /// <summary>A genre and how many completed watches reference it (popularity bar chart).</summary>
    public record GenrePopularityItemDto(string Genre, int Count);

    /// <summary>Recently registered user (recent-activity list).</summary>
    public record RecentUserDto(Guid Id, string Username, string Email, DateTime CreatedAt);

    /// <summary>Recently added film/series (recent-activity list). Type = "Film" | "Series".</summary>
    public record RecentContentDto(Guid Id, string Title, string Type, string? PosterUrl, DateTime CreatedAt);

    /// <summary>Recent paid subscription activity (recent-activity list), sourced from the Payments
    /// table so it stays consistent with MRR. One row per paying user at their most recent payment;
    /// Tier = "Pro" | "ProPlus". <see cref="StartedAt"/> is that latest payment's PaidAt.</summary>
    public record RecentSubscriptionDto(Guid UserId, string Username, string Tier, DateTime StartedAt);

    /// <summary>One day's collected revenue (major currency units, e.g. dollars) for the revenue trend.</summary>
    public record RevenuePointDto(DateTime Date, decimal Amount);

    /// <summary>
    /// Monthly Recurring Revenue snapshot + trend. <see cref="CurrentMrr"/> normalises annual
    /// subscriptions to a monthly figure (annual ÷ 12). <see cref="Trend"/> is per-day revenue
    /// actually collected over the window. <see cref="PaymentCount"/> = 0 means no payments recorded
    /// yet (fresh install / pre-first-billing) so the client can show a "building up" state.
    /// Amounts are in major currency units (Stripe's smallest-unit amounts ÷ 100).
    /// </summary>
    public record MrrDto(decimal CurrentMrr, string Currency, int PaymentCount, System.Collections.Generic.List<RevenuePointDto> Trend);
}
