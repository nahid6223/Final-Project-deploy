namespace Movie.Application.Dtos.WatchHistory
{
    /// <summary>
    /// Aggregate watched state for a season or series: how many episodes exist and how many
    /// the current user has completed. Returned by the bulk toggles and the series-state read.
    /// </summary>
    public record BulkWatchStateDto(int Total, int Watched);
}
