using System;

namespace Movie.Application.Common
{
    /// <summary>
    /// Pacing for releasing a round's matchups. Instead of activating every duel in a round
    /// at once, they open in batches of <see cref="DuelsPerBatch"/> per voting window. A duel
    /// is "queued" while its <c>StartDate</c> is still in the future and becomes votable once
    /// it passes — so the existing StartDate/EndDate window IS the queued-vs-active state
    /// (no separate status flag is needed). The per-duel 24h voting window is unchanged; it
    /// simply starts from each matchup's own activation time instead of the round's start.
    /// </summary>
    public static class DuelReleaseSchedule
    {
        /// <summary>How many matchups in a round become active per voting window (per day).</summary>
        public const int DuelsPerBatch = 2;

        /// <summary>
        /// The [Start, End] voting window for the matchup at 1-based <paramref name="position"/>
        /// within a round. Batch k (0-based) opens k windows after the round's base time; each
        /// matchup still votes for exactly one <paramref name="window"/>.
        /// </summary>
        public static (DateTime Start, DateTime End) WindowFor(DateTime roundStart, int position, TimeSpan window)
        {
            var batchIndex = (position - 1) / DuelsPerBatch;
            var start = roundStart.Add(TimeSpan.FromTicks(window.Ticks * batchIndex));
            return (start, start.Add(window));
        }

        /// <summary>
        /// Total release batches across every round of a knockout that starts with
        /// <paramref name="firstRoundDuels"/> duels (each round halves the count) — used to
        /// size the tournament's overall end date so it stays "active" for the full paced run.
        /// </summary>
        public static int TotalBatches(int firstRoundDuels)
        {
            int total = 0;
            for (int duels = firstRoundDuels; duels >= 1; duels /= 2)
            {
                total += (int)Math.Ceiling(duels / (double)DuelsPerBatch);
                if (duels == 1) break;
            }
            return total;
        }
    }
}
