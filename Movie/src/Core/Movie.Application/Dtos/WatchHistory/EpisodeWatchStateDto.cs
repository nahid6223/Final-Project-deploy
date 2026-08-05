namespace Movie.Application.Dtos.WatchHistory
{
    /// <summary>Result of toggling a single episode's watched state.</summary>
    public record EpisodeWatchStateDto(bool IsCompleted);
}
