using System;

namespace Movie.Application.Dtos.WatchRoom
{
    public record CreateWatchRoomResultDto(
        Guid WatchRoomId,
        string RoomCode
    );
}
