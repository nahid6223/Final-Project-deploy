namespace Movie.Domain.Enums
{
    /// <summary>Shape of a quest, which drives how progress/completion is tracked.</summary>
    public enum QuestType
    {
        OneTime = 0,     // completed once, never re-triggered
        Tiered = 1,      // progressive milestones; each threshold is its own Quest row
        Repeatable = 2   // re-triggers each cycle (e.g. weekly), keyed by CycleKey
    }
}
