using Movie.Domain.Models.Common;
using Movie.Domain.Models.Content;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;

namespace Movie.Domain.Models.Social
{
    /// <summary>
    /// A synchronized "Watch Together" room: a group of users watching the same film or
    /// episode in lock-step. Playback state (position + play/pause) is denormalized onto the
    /// room so a late joiner can be synced to the current moment, and any participant can
    /// drive it (no host). Lifecycle is ephemeral — the room deactivates itself when the last
    /// participant leaves, and a background job reaps stale/empty rooms.
    /// Exactly one of <see cref="FilmId"/> / <see cref="EpisodeId"/> is set (DB check constraint).
    /// </summary>
    public class WatchRoom : BaseEntity
    {
        /// <summary>Short, human-shareable code (6 uppercase alphanumeric chars). Unique + indexed.</summary>
        public string RoomCode { get; set; } = null!;

        public string Name { get; set; } = null!;

        // --- Content: exactly one of these is populated -------------------------------------
        public Guid? FilmId { get; set; }
        public Film? Film { get; set; }

        public Guid? EpisodeId { get; set; }
        public Episode? Episode { get; set; }

        // --- Ownership ----------------------------------------------------------------------
        public Guid CreatedByUserId { get; set; }
        public AppUser? CreatedByUser { get; set; }

        /// <summary>Upper bound on concurrent seats (2..50).</summary>
        public int MaxSeats { get; set; } = 12;

        /// <summary>Bumped on every join / leave / playback-sync — drives the stale-room reaper.</summary>
        public DateTime LastActivityAt { get; set; }

        public bool IsActive { get; set; } = true;

        // --- Shared playback state (for sync-on-join) ---------------------------------------
        public double CurrentPlaybackPositionSeconds { get; set; } = 0;
        public bool IsPlaying { get; set; } = false;

        public ICollection<WatchRoomParticipant> Participants { get; set; } = new List<WatchRoomParticipant>();
    }
}
