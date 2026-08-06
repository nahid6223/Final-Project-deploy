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

    public record OneTimeQuestDto(
        Guid QuestId,
        string Title,
        string Description,
        string Icon,
        int TokenReward,
        bool Completed,
        DateTime? CompletedAt);

    public record TierDto(int Threshold, int TokenReward, bool Completed);

    /// <summary>A whole tiered track (e.g. countries) with the user's current metric and per-tier state.</summary>
    public record TieredQuestDto(
        string TriggerType,
        string Title,
        string Description,
        string Icon,
        int CurrentValue,
        int? NextThreshold,
        List<TierDto> Tiers);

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
