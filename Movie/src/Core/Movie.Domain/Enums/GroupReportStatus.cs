namespace Movie.Domain.Enums
{
    public enum GroupReportStatus
    {
        Pending = 0,
        Resolved = 1,   // an action (warn/ban) was taken
        Dismissed = 2   // reviewed, no action
    }
}
