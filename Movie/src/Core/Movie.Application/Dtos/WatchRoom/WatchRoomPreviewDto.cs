using System;
using Movie.Application.Dtos.Episode;
using Movie.Application.Dtos.Film;

namespace Movie.Application.Dtos.WatchRoom
{
    /// <summary>"Before joining" preview of a room — enough to render the lobby without consuming a
    /// seat. Reuses the existing Film / Episode DTOs for the content summary; exactly one is set.</summary>
    public record WatchRoomPreviewDto(
        Guid WatchRoomId,
        string RoomCode,
        string Name,
        bool IsActive,
        int MaxSeats,
        int OccupiedSeats,
        GetFilmDto? Film,
        GetEpisodeDto? Episode
    );
}
