using System;

namespace Movie.Application.Dtos.WatchRoom
{
    /// <summary>Result of a playback sync — carries the triggering user's name so peers can show
    /// "{Username} paused the video". Action is one of "play" / "pause" / "seek".</summary>
    public record WatchRoomPlaybackSyncDto(
        string Action,
        double PositionSeconds,
        bool IsPlaying,
        Guid TriggeredByUserId,
        string TriggeredByUsername
    );
}
