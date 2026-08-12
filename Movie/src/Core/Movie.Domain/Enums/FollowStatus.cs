namespace Movie.Domain.Enums
{
    /// <summary>
    /// State of a <see cref="Movie.Domain.Models.Social.UserFollow"/> row.
    /// Follows of PUBLIC profiles are created <see cref="Accepted"/> immediately.
    /// Follows of PRIVATE profiles start <see cref="Pending"/> and only become
    /// <see cref="Accepted"/> once the target user approves the request.
    /// </summary>
    public enum FollowStatus
    {
        Pending = 0,
        Accepted = 1
    }
}
