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
        /// One-time no-backfill baseline: for existing users, record already-satisfied quests as completed
        /// but UNCREDITED, so shipping the feature never retroactively pays out. Guarded to run once
        /// (skips as soon as any progress row exists). Invoked from DataSeeder at startup.
        /// </summary>
        Task RunBaselineAsync();
    }
}
