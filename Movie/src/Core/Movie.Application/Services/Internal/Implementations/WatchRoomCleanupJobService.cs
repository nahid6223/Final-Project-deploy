using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Interfaces.Repositories;

namespace Movie.Application.Services.Internal.Implementations
{
    public class WatchRoomCleanupJobService : IWatchRoomCleanupJobService
    {
        private readonly IWatchRoomRepository _roomRepository;
        private readonly IWatchRoomParticipantRepository _participantRepository;
        private readonly ILogger<WatchRoomCleanupJobService> _logger;

        // How long a room may sit idle (no join / leave / playback / chat) before it is reaped.
        private static readonly TimeSpan IdleTtl = TimeSpan.FromHours(24);

        public WatchRoomCleanupJobService(
            IWatchRoomRepository roomRepository,
            IWatchRoomParticipantRepository participantRepository,
            ILogger<WatchRoomCleanupJobService> logger)
        {
            _roomRepository = roomRepository;
            _participantRepository = participantRepository;
            _logger = logger;
        }

        public async Task CleanupStaleRoomsAsync()
        {
            var cutoff = DateTime.UtcNow - IdleTtl;

            var activeRooms = await _roomRepository.GetAllAsync(
                predicate: r => r.IsActive, enableTracking: true);
            if (activeRooms.Count == 0)
                return;

            // Rooms that still have at least one live seat — used to detect orphans (crashed
            // connections that never fired OnDisconnectedAsync).
            var roomsWithConnected = (await _participantRepository
                    .GetAll(p => p.IsConnected)
                    .Select(p => p.WatchRoomId)
                    .Distinct()
                    .ToListAsync())
                .ToHashSet();

            var staleCount = 0;
            var orphanCount = 0;
            foreach (var room in activeRooms)
            {
                var isStale = room.LastActivityAt < cutoff;
                var isOrphan = !roomsWithConnected.Contains(room.Id);
                if (!isStale && !isOrphan)
                    continue;

                room.IsActive = false;
                _roomRepository.Update(room);
                if (isStale) staleCount++; else orphanCount++;
            }

            if (staleCount + orphanCount > 0)
            {
                await _roomRepository.SaveChangesAsync();
                _logger.LogInformation(
                    "WatchRoom cleanup deactivated {Total} room(s): {Stale} stale (>24h idle), {Orphan} orphaned (no live seats)",
                    staleCount + orphanCount, staleCount, orphanCount);
            }
        }
    }
}
