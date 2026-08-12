namespace Movie.Application.Dtos.User
{
    /// <summary>
    /// Outcome of POST follow. <see cref="Status"/> is "accepted" for a public profile
    /// (instant follow) or "pending" when a private profile received a follow request.
    /// </summary>
    public record FollowResultDto(string Status);
}
