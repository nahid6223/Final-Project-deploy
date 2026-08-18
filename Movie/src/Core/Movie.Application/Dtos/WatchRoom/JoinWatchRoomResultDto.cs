using System;
using System.Collections.Generic;

namespace Movie.Application.Dtos.WatchRoom
{
    /// <summary>Returned to a user who has just joined: their assigned seat, the current shared
    /// playback state to sync to, and the roster of everyone already in the room.</summary>
    public record JoinWatchRoomResultDto(
        Guid WatchRoomId,
        string RoomCode,
        int SeatNumber,
        double CurrentPlaybackPositionSeconds,
        bool IsPlaying,
        WatchRoomParticipantDto Self,
        IEnumerable<WatchRoomParticipantDto> Participants
    );
}
