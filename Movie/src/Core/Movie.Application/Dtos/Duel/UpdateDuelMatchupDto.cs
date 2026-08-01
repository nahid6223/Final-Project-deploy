using System;

namespace Movie.Application.Dtos.Duel
{
    /// <summary>
    /// Admin edit of a Round 1 matchup — replace either side (or both). Null keeps the
    /// current film on that side. Only allowed before the duel has received any votes.
    /// </summary>
    public record UpdateDuelMatchupDto(
        Guid? FilmAId,
        Guid? FilmBId
    );
}
