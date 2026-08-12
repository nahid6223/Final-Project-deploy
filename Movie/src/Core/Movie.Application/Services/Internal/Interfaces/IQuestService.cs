using Movie.Application.Dtos.Quest;
using Movie.Domain.Enums;
using System;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IQuestService
    {
        /// <summary>
        /// Re-evaluate the quests behind a trigger for a user and auto-credit tokens for any that are
        /// newly satisfied. Safe to call from existing service write paths — it no-ops when nothing changed.
        /// Never throws into the caller (failures are swallowed so a quest hiccup can't break the action).
        /// </summary>
        Task EvaluateAsync(Guid userId, QuestTriggerType trigger);

        /// <summary>The user's full quest board (grouped one-time / tiered / repeatable) for the Tasks page.</summary>
        Task<QuestsOverviewDto> GetMyQuestsAsync(Guid userId);

        /// <summary>
        /// Claim the reward for the user's lowest reached-but-unclaimed tier of a tiered milestone track.
        /// Grants that ONE tier's tokens and marks it claimed; call again to claim the next one. Throws
        /// <see cref="System.Collections.Generic.KeyNotFoundException"/> if the track doesn't exist and
        /// <see cref="System.InvalidOperationException"/> if there's nothing claimable.
        /// </summary>
        Task<ClaimTierResultDto> ClaimTierAsync(Guid userId, QuestTriggerType trigger);

        /// <summary>
        /// Claim the reward for a completed-but-unclaimed one-time quest (by its quest id). Grants the
        /// reward once and marks it claimed. Throws <see cref="System.Collections.Generic.KeyNotFoundException"/>
        /// if the quest doesn't exist and <see cref="System.InvalidOperationException"/> if it isn't
        /// completed yet or was already claimed.
        /// </summary>
        Task<ClaimOneTimeResultDto> ClaimOneTimeAsync(Guid userId, Guid questId);

        /// <summary>Whether the user has at least one claimable reward (reached tier OR completed one-time
        /// quest that hasn't been claimed) — powers the navbar Tasks dot. Single indexed query.</summary>
        Task<bool> HasClaimableAsync(Guid userId);

        /// <summary>
        /// One-time no-backfill baseline: for existing users, record already-satisfied quests as completed
        /// but UNCREDITED, so shipping the feature never retroactively pays out. Guarded to run once
        /// (skips as soon as any progress row exists). Invoked from DataSeeder at startup.
        /// </summary>
        Task RunBaselineAsync();
    }
}
