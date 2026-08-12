using System;
using System.Collections.Generic;

namespace Movie.Application.Dtos.Quest
{
    /// <summary>Full quest board for a user, grouped by category for the Tasks page.</summary>
    public record QuestsOverviewDto(
        List<OneTimeQuestDto> OneTime,
        List<TieredQuestDto> Tiered,
        List<RepeatableQuestDto> Repeatable,
        int Tokens);

    /// <summary>A one-time quest. Now MANUAL-claim like tiered milestones: <paramref name="Completed"/> =
    /// the quest was satisfied (a progress row exists); <paramref name="Claimed"/> = its reward has been
    /// released; <paramref name="IsClaimable"/> = Completed &amp;&amp; !Claimed (show the Claim button).</summary>
    public record OneTimeQuestDto(
        Guid QuestId,
        string Title,
        string Description,
        string Icon,
        int TokenReward,
        bool Completed,
        DateTime? CompletedAt,
        bool Claimed,
        bool IsClaimable);

    /// <summary>One tier of a tiered track. <paramref name="Reached"/> = the metric has crossed the
    /// threshold (a progress row exists); <paramref name="Claimed"/> = its reward has been released.
    /// A tier with Reached &amp;&amp; !Claimed is the pending, claimable state.</summary>
    public record TierDto(int Threshold, int TokenReward, bool Reached, bool Claimed);

    /// <summary>A whole tiered track (e.g. countries) with the user's current metric and per-tier state.
    /// <paramref name="IsClaimable"/> is true when at least one reached tier is still unclaimed, so the
    /// frontend can show the Claim button; <paramref name="NextClaimReward"/> is the token reward of the
    /// next tier a claim would release (0 when nothing is claimable).</summary>
    public record TieredQuestDto(
        string TriggerType,
        string Title,
        string Description,
        string Icon,
        int CurrentValue,
        int? NextThreshold,
        bool IsClaimable,
        int NextClaimReward,
        List<TierDto> Tiers);

    /// <summary>Result of claiming one tier: the reward released, the user's new token balance, and the
    /// refreshed track state (so the client re-renders and knows if another tier is still claimable).</summary>
    public record ClaimTierResultDto(int RewardGranted, int Tokens, TieredQuestDto Quest);

    /// <summary>Result of claiming a one-time quest: reward released, new balance, and refreshed quest.</summary>
    public record ClaimOneTimeResultDto(int RewardGranted, int Tokens, OneTimeQuestDto Quest);

    /// <summary>Lightweight "does the user have anything to claim?" signal for the navbar dot — true when
    /// any reached tier or completed one-time quest is still unclaimed.</summary>
    public record ClaimableStatusDto(bool HasClaimable);

    public record RepeatableQuestDto(
        Guid QuestId,
        string Title,
        string Description,
        string Icon,
        int TokenReward,
        string? CycleKey,
        bool Available,
        bool CompletedThisCycle);
}
