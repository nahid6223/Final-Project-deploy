using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;
using System;

namespace Movie.Domain.Models.Social
{
    /// <summary>
    /// A user's membership in a <see cref="WatchRoom"/>. One row per user per room (reused across
    /// re-joins): when a user leaves or drops, <see cref="IsConnected"/> flips to false and the seat
    /// is freed rather than deleting the row. A filtered unique index on
    /// (WatchRoomId, SeatNumber) WHERE IsConnected prevents two live users sharing a seat.
    /// </summary>
    public class WatchRoomParticipant : BaseEntity
    {
        public Guid WatchRoomId { get; set; }
        public WatchRoom? WatchRoom { get; set; }

        public Guid UserId { get; set; }
        public AppUser? User { get; set; }

        /// <summary>Assigned on join — the first free seat in [0, MaxSeats).</summary>
        public int SeatNumber { get; set; }

        public DateTime JoinedAt { get; set; }

        /// <summary>True while a live SignalR connection holds the seat.</summary>
        public bool IsConnected { get; set; } = true;

        /// <summary>
        /// The SignalR connection currently holding this seat. Set on join, cleared on leave/drop.
        /// Lets <c>OnDisconnectedAsync</c> map a dropped connection back to the seat(s) to free,
        /// since SignalR does not expose group membership server-side.
        /// </summary>
        public string? ConnectionId { get; set; }
    }
}
