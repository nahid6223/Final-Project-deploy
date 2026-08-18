using System;

namespace Movie.Application.Dtos.WatchRoom
{
    /// <summary>Create-room request body. Exactly one of <paramref name="FilmId"/> /
    /// <paramref name="EpisodeId"/> must be supplied. The creator is taken from the JWT, never the body.</summary>
    public record CreateWatchRoomDto(
        string Name,
        Guid? FilmId,
        Guid? EpisodeId,
        int MaxSeats
    );
}
