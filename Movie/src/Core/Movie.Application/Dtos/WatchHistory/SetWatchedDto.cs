namespace Movie.Application.Dtos.WatchHistory
{
    /// <summary>Desired watched state for a bulk (season/series) mark operation.</summary>
    public record SetWatchedDto(bool Watched);
}
