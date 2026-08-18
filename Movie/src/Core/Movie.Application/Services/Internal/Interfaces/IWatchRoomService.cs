using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Movie.Application.Dtos.WatchRoom;

namespace Movie.Application.Services.Internal.Interfaces
{
    /// <summary>
    /// Orchestrates Watch Together rooms: creation, seat assignment on join, seat release on
    /// leave/disconnect, the "before joining" preview, and the shared-playback / ephemeral-chat
    /// operations the SignalR hub broadcasts. All acting-user ids come from the caller (derived
    /// from the JWT), never from client-supplied bodies.
    /// </summary>
    public interface IWatchRoomService
    {
        /// <summary>Create a room owned by <paramref name="userId"/>. Validates exactly one of
        /// film/episode, that it exists, and the seat bound. Returns the new id + share code.</summary>
        Task<CreateWatchRoomResultDto> CreateAsync(Guid userId, CreateWatchRoomDto dto);

        /// <summary>Assign the caller the first free seat in the room and return the current shared
        /// playback state + roster. Throws if the room is full or inactive. Idempotent per user:
        /// re-joining reuses the same membership row.</summary>
        Task<JoinWatchRoomResultDto> JoinAsync(Guid userId, string roomCode, string connectionId);

        /// <summary>Release the caller's seat in the room (IsConnected = false). Deactivates the room
        /// when the last connected participant leaves. Returns null if the user held no seat.</summary>
        Task<WatchRoomLeaveResultDto?> LeaveAsync(Guid userId, string roomCode);

        /// <summary>Release every seat held by a dropped SignalR connection (browser close / network
        /// drop). Returns one result per freed seat so the hub can broadcast each departure.</summary>
        Task<IReadOnlyList<WatchRoomLeaveResultDto>> LeaveByConnectionAsync(string connectionId);

        /// <summary>Room details for the pre-join lobby. Does not consume a seat.</summary>
        Task<WatchRoomPreviewDto> GetByCodeAsync(string roomCode);

        /// <summary>Connected participants of a room, ordered by seat.</summary>
        Task<IReadOnlyList<WatchRoomParticipantDto>> GetParticipantsAsync(Guid watchRoomId);

        /// <summary>Apply a play / pause / seek from a participant to the room's shared state and
        /// return the payload to relay to the other viewers. Any participant may drive playback.</summary>
        Task<WatchRoomPlaybackSyncDto> SyncPlaybackAsync(Guid userId, string roomCode, string action, double positionSeconds);

        /// <summary>Validate and build (never persist) an in-room chat line for broadcast.</summary>
        Task<WatchRoomChatMessageDto> BuildChatMessageAsync(Guid userId, string roomCode, string message);
    }
}
