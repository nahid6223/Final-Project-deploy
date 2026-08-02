namespace Movie.Application.Dtos.Group
{
    /// <summary>The group's current invite code (frontend builds the shareable link).</summary>
    public record GroupInviteDto(string Code);
}
