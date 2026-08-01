using System;

namespace Movie.Application.Dtos.Tournament
{
    /// <summary>
    /// Optional knobs for the admin "Start New Tournament" action. All optional so the
    /// admin can just click the button; defaults: 100 films, 24h per round, auto name.
    /// </summary>
    public record StartTournamentDto(
        string? Name,
        int? TotalFilms,
        int? RoundDurationHours
    );
}
