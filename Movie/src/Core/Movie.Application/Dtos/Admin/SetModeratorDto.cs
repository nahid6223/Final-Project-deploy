namespace Movie.Application.Dtos.Admin
{
    /// <summary>Grant (true) or revoke (false) the Moderator role for a user.</summary>
    public record SetModeratorDto(bool IsModerator);
}
