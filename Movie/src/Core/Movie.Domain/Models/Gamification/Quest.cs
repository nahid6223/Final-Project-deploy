using Movie.Domain.Enums;
using Movie.Domain.Models.Common;
using System.Collections.Generic;

namespace Movie.Domain.Models.Gamification
{
    /// <summary>
    /// A static quest definition (seeded via DataSeeder, topped up by Title). Tiered quests are
    /// modelled as one row per tier (each with its own <see cref="TierThreshold"/> and reward),
    /// sharing a <see cref="TriggerType"/>. Repeatable quests have a single row and re-trigger per
    /// cycle (see <c>UserQuestProgress.CycleKey</c>).
    /// </summary>
    public class Quest : BaseEntity
    {
        public string Title { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public QuestType Type { get; set; }
        public QuestTriggerType TriggerType { get; set; }

        /// <summary>Milestone value for Tiered quests (metric ≥ threshold = satisfied); null otherwise.</summary>
        public int? TierThreshold { get; set; }

        public int TokenReward { get; set; }

        /// <summary>Icon identifier (emoji or lucide-style name) rendered by the Tasks page.</summary>
        public string Icon { get; set; } = string.Empty;

        /// <summary>Display order within the page (lower first).</summary>
        public int SortOrder { get; set; }

        public ICollection<UserQuestProgress> Progress { get; set; } = new List<UserQuestProgress>();
    }
}
