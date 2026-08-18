using System;
using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Movie.Application.Dtos.WatchRoom;
using Movie.Application.Services.Internal.Interfaces;

namespace Movie.Infrustructure.Realtime
{
    /// <summary>
    /// Real-time "Watch Together" hub. Clients call JoinRoom(roomCode) to subscribe to a SignalR
    /// group named "watchroom-{code}", then drive/receive shared playback and ephemeral chat:
    ///   • UserJoined / UserLeft   — roster changes (with the affected seat)
    ///   • PlaybackSynced          — a peer pressed play / pause / seek
    ///   • ChatMessageReceived     — an in-room chat line (never persisted)
    /// Seat assignment, membership checks and playback state all live in IWatchRoomService; the hub
    /// only maps connections to groups and relays. Any participant may drive playback (no host).
    /// </summary>
    [Authorize]
    public class WatchRoomHub : Hub
    {
        private readonly IWatchRoomService _watchRoomService;

        public WatchRoomHub(IWatchRoomService watchRoomService)
        {
            _watchRoomService = watchRoomService;
        }

        private Guid UserId() => Guid.Parse(Context.User!.FindFirstValue(ClaimTypes.NameIdentifier)!);
        private static string GroupName(string roomCode) => $"watchroom-{roomCode.Trim().ToUpperInvariant()}";

        /// <summary>Take a seat and subscribe to the room. Returns the caller's seat + the current
        /// shared playback state + roster; announces the arrival to everyone else.</summary>
        public async Task<JoinWatchRoomResultDto> JoinRoom(string roomCode)
        {
            try
            {
                var result = await _watchRoomService.JoinAsync(UserId(), roomCode, Context.ConnectionId);
                await Groups.AddToGroupAsync(Context.ConnectionId, GroupName(result.RoomCode));
                await Clients.OthersInGroup(GroupName(result.RoomCode)).SendAsync("UserJoined", result.Self);
                return result;
            }
            catch (Exception ex)
            {
                throw new HubException(ex.Message);
            }
        }

        /// <summary>Give up the seat and unsubscribe; tells the rest which seat just freed up.</summary>
        public async Task LeaveRoom(string roomCode)
        {
            try
            {
                var result = await _watchRoomService.LeaveAsync(UserId(), roomCode);
                await Groups.RemoveFromGroupAsync(Context.ConnectionId, GroupName(roomCode));

                if (result is not null)
                    await Clients.Group(GroupName(result.RoomCode)).SendAsync("UserLeft", new
                    {
                        userId = result.UserId,
                        seatNumber = result.SeatNumber,
                        roomDeactivated = result.RoomDeactivated
                    });
            }
            catch (Exception ex)
            {
                throw new HubException(ex.Message);
            }
        }

        /// <summary>Relay a play / pause / seek to the other viewers after applying it to the room's
        /// shared state. <paramref name="action"/> is "play", "pause", or "seek".</summary>
        public async Task SyncPlayback(string roomCode, string action, double positionSeconds)
        {
            try
            {
                var result = await _watchRoomService.SyncPlaybackAsync(UserId(), roomCode, action, positionSeconds);
                await Clients.OthersInGroup(GroupName(roomCode)).SendAsync("PlaybackSynced", result);
            }
            catch (Exception ex)
            {
                throw new HubException(ex.Message);
            }
        }

        /// <summary>Broadcast an ephemeral chat line to the room (validated, never persisted).</summary>
        public async Task SendChatMessage(string roomCode, string message)
        {
            try
            {
                var dto = await _watchRoomService.BuildChatMessageAsync(UserId(), roomCode, message);
                await Clients.Group(GroupName(roomCode)).SendAsync("ChatMessageReceived", dto);
            }
            catch (Exception ex)
            {
                throw new HubException(ex.Message);
            }
        }

        /// <summary>Browser close / network drop: free every seat this connection held and announce
        /// each departure so peers can clear those seats.</summary>
        public override async Task OnDisconnectedAsync(Exception? exception)
        {
            var results = await _watchRoomService.LeaveByConnectionAsync(Context.ConnectionId);
            foreach (var result in results)
            {
                await Clients.Group(GroupName(result.RoomCode)).SendAsync("UserLeft", new
                {
                    userId = result.UserId,
                    seatNumber = result.SeatNumber,
                    roomDeactivated = result.RoomDeactivated
                });
            }

            await base.OnDisconnectedAsync(exception);
        }
    }
}
