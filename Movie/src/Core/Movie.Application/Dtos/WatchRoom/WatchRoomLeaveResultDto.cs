using System;

namespace Movie.Application.Dtos.WatchRoom
{
    /// <summary>Outcome of a leave/disconnect — the freed seat (so peers can clear it visually),
    /// the room code (needed by the disconnect path, which starts from a connection id), and
    /// whether that leave emptied and deactivated the room.</summary>
    public record WatchRoomLeaveResultDto(
        Guid WatchRoomId,
        string RoomCode,
        Guid UserId,
        int SeatNumber,
        bool RoomDeactivated
    );
}
