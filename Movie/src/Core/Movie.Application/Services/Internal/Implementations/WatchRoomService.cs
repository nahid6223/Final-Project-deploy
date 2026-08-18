using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Cryptography;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Movie.Application.Dtos.WatchRoom;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Social;

namespace Movie.Application.Services.Internal.Implementations
{
    public class WatchRoomService : IWatchRoomService
    {
        private readonly IWatchRoomRepository _roomRepository;
        private readonly IWatchRoomParticipantRepository _participantRepository;
        private readonly IFilmService _filmService;
        private readonly IEpisodeService _episodeService;
        private readonly ILogger<WatchRoomService> _logger;

        private const int CodeLength = 6;
        // Uppercase alphanumeric minus visually ambiguous chars (0/O, 1/I) for readable share codes.
        private const string CodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        private const int MinSeats = 2;
        private const int MaxSeatsLimit = 50;
        private const int MaxChatLength = 500;

        private static readonly string[] AllowedActions = { "play", "pause", "seek" };

        public WatchRoomService(
            IWatchRoomRepository roomRepository,
            IWatchRoomParticipantRepository participantRepository,
            IFilmService filmService,
            IEpisodeService episodeService,
            ILogger<WatchRoomService> logger)
        {
            _roomRepository = roomRepository;
            _participantRepository = participantRepository;
            _filmService = filmService;
            _episodeService = episodeService;
            _logger = logger;
        }

        public async Task<CreateWatchRoomResultDto> CreateAsync(Guid userId, CreateWatchRoomDto dto)
        {
            var name = dto.Name?.Trim();
            if (string.IsNullOrWhiteSpace(name))
                throw new InvalidOperationException("Room name is required.");
            if (name.Length > 100)
                throw new InvalidOperationException("Room name must be 100 characters or fewer.");

            var hasFilm = dto.FilmId.HasValue;
            var hasEpisode = dto.EpisodeId.HasValue;
            if (hasFilm == hasEpisode)
                throw new InvalidOperationException("Provide exactly one of filmId or episodeId.");

            if (dto.MaxSeats < MinSeats || dto.MaxSeats > MaxSeatsLimit)
                throw new InvalidOperationException($"Max seats must be between {MinSeats} and {MaxSeatsLimit}.");

            // Content must exist (reuses the existing Film / Episode services).
            if (hasFilm && await _filmService.GetByIdAsync(dto.FilmId!.Value) is null)
                throw new KeyNotFoundException("The selected film was not found.");
            if (hasEpisode && await _episodeService.GetByIdAsync(dto.EpisodeId!.Value) is null)
                throw new KeyNotFoundException("The selected episode was not found.");

            var now = DateTime.UtcNow;
            var room = new WatchRoom
            {
                RoomCode = await GenerateUniqueRoomCodeAsync(),
                Name = name,
                FilmId = dto.FilmId,
                EpisodeId = dto.EpisodeId,
                CreatedByUserId = userId,
                MaxSeats = dto.MaxSeats,
                LastActivityAt = now,
                IsActive = true,
                CurrentPlaybackPositionSeconds = 0,
                IsPlaying = false
            };

            await _roomRepository.AddAsync(room);
            await _roomRepository.SaveChangesAsync();

            _logger.LogInformation(
                "WatchRoom created: {RoomId} code {RoomCode} by user {UserId} ({SeatCount} seats)",
                room.Id, room.RoomCode, userId, room.MaxSeats);

            return new CreateWatchRoomResultDto(room.Id, room.RoomCode);
        }

        public async Task<JoinWatchRoomResultDto> JoinAsync(Guid userId, string roomCode, string connectionId)
        {
            var room = await LoadActiveRoomAsync(roomCode, enableTracking: true);

            var existing = await _participantRepository.GetAsync(
                p => p.WatchRoomId == room.Id && p.UserId == userId, enableTracking: true);

            int seat;
            if (existing is not null && existing.IsConnected)
            {
                // Re-joining from another tab/connection — keep the seat already held.
                seat = existing.SeatNumber;
            }
            else
            {
                var occupied = await _participantRepository
                    .GetAll(p => p.WatchRoomId == room.Id && p.IsConnected && p.UserId != userId)
                    .Select(p => p.SeatNumber)
                    .ToListAsync();

                seat = FirstFreeSeat(occupied, room.MaxSeats);
                if (seat < 0)
                    throw new InvalidOperationException("This room is full.");
            }

            var now = DateTime.UtcNow;
            if (existing is not null)
            {
                existing.IsConnected = true;
                existing.SeatNumber = seat;
                existing.ConnectionId = connectionId;
                existing.JoinedAt = now;
                _participantRepository.Update(existing);
            }
            else
            {
                await _participantRepository.AddAsync(new WatchRoomParticipant
                {
                    WatchRoomId = room.Id,
                    UserId = userId,
                    SeatNumber = seat,
                    JoinedAt = now,
                    IsConnected = true,
                    ConnectionId = connectionId
                });
            }

            room.LastActivityAt = now;
            _roomRepository.Update(room);

            try
            {
                await _roomRepository.SaveChangesAsync();
            }
            catch (DbUpdateException)
            {
                // The filtered unique index rejected a double-booked seat (two users raced for the
                // same slot). The DB guard held; ask the client to retry the join.
                throw new InvalidOperationException("The room state just changed — please try joining again.");
            }

            var roster = await _participantRepository.GetAllAsync(
                predicate: p => p.WatchRoomId == room.Id && p.IsConnected,
                include: q => q.Include(p => p.User),
                enableTracking: false);

            var participantDtos = roster.OrderBy(p => p.SeatNumber).Select(MapParticipant).ToList();
            var self = participantDtos.First(d => d.UserId == userId);

            _logger.LogInformation(
                "User {UserId} joined WatchRoom {RoomCode} at seat {Seat} ({Count} connected)",
                userId, room.RoomCode, seat, participantDtos.Count);

            return new JoinWatchRoomResultDto(
                room.Id, room.RoomCode, seat,
                room.CurrentPlaybackPositionSeconds, room.IsPlaying,
                self, participantDtos);
        }

        public async Task<WatchRoomLeaveResultDto?> LeaveAsync(Guid userId, string roomCode)
        {
            var code = Normalize(roomCode);
            var room = await _roomRepository.GetAsync(r => r.RoomCode == code, enableTracking: true);
            if (room is null) return null;

            var participant = await _participantRepository.GetAsync(
                p => p.WatchRoomId == room.Id && p.UserId == userId && p.IsConnected, enableTracking: true);
            if (participant is null) return null;

            var result = await ReleaseSeatAsync(
                room, participant,
                remainingPredicate: p => p.WatchRoomId == room.Id && p.IsConnected && p.UserId != userId);

            await _roomRepository.SaveChangesAsync();

            _logger.LogInformation(
                "User {UserId} left WatchRoom {RoomCode} (seat {Seat}); roomDeactivated={Deactivated}",
                userId, room.RoomCode, result.SeatNumber, result.RoomDeactivated);

            return result;
        }

        public async Task<IReadOnlyList<WatchRoomLeaveResultDto>> LeaveByConnectionAsync(string connectionId)
        {
            var participants = await _participantRepository.GetAllAsync(
                predicate: p => p.ConnectionId == connectionId && p.IsConnected,
                include: q => q.Include(p => p.WatchRoom),
                enableTracking: true);

            if (participants.Count == 0)
                return Array.Empty<WatchRoomLeaveResultDto>();

            var results = new List<WatchRoomLeaveResultDto>();
            foreach (var participant in participants)
            {
                var room = participant.WatchRoom;
                if (room is null) continue;

                // Exclude the whole dropped connection from the "who's left" count.
                var result = await ReleaseSeatAsync(
                    room, participant,
                    remainingPredicate: p => p.WatchRoomId == room.Id && p.IsConnected && p.ConnectionId != connectionId);
                results.Add(result);
            }

            await _participantRepository.SaveChangesAsync();

            _logger.LogInformation(
                "Connection {ConnectionId} dropped — freed {Count} seat(s) across watch rooms",
                connectionId, results.Count);

            return results;
        }

        public async Task<WatchRoomPreviewDto> GetByCodeAsync(string roomCode)
        {
            var code = Normalize(roomCode);
            var room = await _roomRepository.GetAsync(r => r.RoomCode == code);
            if (room is null)
                throw new KeyNotFoundException("Room not found.");

            var occupied = await _participantRepository.CountAsync(
                p => p.WatchRoomId == room.Id && p.IsConnected);

            var film = room.FilmId.HasValue ? await _filmService.GetByIdAsync(room.FilmId.Value) : null;
            var episode = room.EpisodeId.HasValue ? await _episodeService.GetByIdAsync(room.EpisodeId.Value) : null;

            return new WatchRoomPreviewDto(
                room.Id, room.RoomCode, room.Name, room.IsActive,
                room.MaxSeats, occupied, film, episode);
        }

        public async Task<IReadOnlyList<WatchRoomParticipantDto>> GetParticipantsAsync(Guid watchRoomId)
        {
            var participants = await _participantRepository.GetAllAsync(
                predicate: p => p.WatchRoomId == watchRoomId && p.IsConnected,
                include: q => q.Include(p => p.User),
                enableTracking: false);

            return participants.OrderBy(p => p.SeatNumber).Select(MapParticipant).ToList();
        }

        public async Task<WatchRoomPlaybackSyncDto> SyncPlaybackAsync(
            Guid userId, string roomCode, string action, double positionSeconds)
        {
            var normalizedAction = action?.Trim().ToLowerInvariant();
            if (normalizedAction is null || !AllowedActions.Contains(normalizedAction))
                throw new InvalidOperationException("Action must be one of: play, pause, seek.");

            var position = positionSeconds < 0 ? 0 : positionSeconds;

            var room = await LoadActiveRoomAsync(roomCode, enableTracking: true);

            var participant = await _participantRepository.GetAsync(
                p => p.WatchRoomId == room.Id && p.UserId == userId && p.IsConnected,
                include: q => q.Include(p => p.User),
                enableTracking: false);
            if (participant is null)
                throw new UnauthorizedAccessException("You are not a participant of this room.");

            room.CurrentPlaybackPositionSeconds = position;
            room.IsPlaying = normalizedAction switch
            {
                "play" => true,
                "pause" => false,
                _ => room.IsPlaying // seek preserves the play/pause state
            };
            room.LastActivityAt = DateTime.UtcNow;
            _roomRepository.Update(room);
            await _roomRepository.SaveChangesAsync();

            var username = participant.User?.UserName ?? "Someone";
            _logger.LogInformation(
                "Playback {Action}@{Position}s in WatchRoom {RoomCode} by {UserId} ({Username})",
                normalizedAction, position, room.RoomCode, userId, username);

            return new WatchRoomPlaybackSyncDto(normalizedAction, position, room.IsPlaying, userId, username);
        }

        public async Task<WatchRoomChatMessageDto> BuildChatMessageAsync(Guid userId, string roomCode, string message)
        {
            var trimmed = message?.Trim();
            if (string.IsNullOrWhiteSpace(trimmed))
                throw new InvalidOperationException("Message cannot be empty.");
            if (trimmed.Length > MaxChatLength)
                throw new InvalidOperationException($"Message must be {MaxChatLength} characters or fewer.");

            var room = await LoadActiveRoomAsync(roomCode, enableTracking: true);

            var participant = await _participantRepository.GetAsync(
                p => p.WatchRoomId == room.Id && p.UserId == userId && p.IsConnected,
                include: q => q.Include(p => p.User),
                enableTracking: false);
            if (participant is null)
                throw new UnauthorizedAccessException("You are not a participant of this room.");

            // Keep the room warm while people are actively chatting.
            room.LastActivityAt = DateTime.UtcNow;
            _roomRepository.Update(room);
            await _roomRepository.SaveChangesAsync();

            // Ephemeral: chat is never persisted. Log only the moderation trail (who/where/length)
            // so abuse can be investigated without storing message contents.
            _logger.LogInformation(
                "WatchRoom chat: user {UserId} in room {RoomId} sent a {Length}-char message",
                userId, room.Id, trimmed.Length);

            return new WatchRoomChatMessageDto(
                userId,
                participant.User?.UserName ?? "Someone",
                participant.User?.ProfilePictureUrl,
                trimmed,
                DateTime.UtcNow);
        }

        /* ------------------------------- helpers ------------------------------- */

        /// <summary>Marks a tracked participant disconnected, frees the seat, bumps room activity,
        /// and deactivates the room when no connected participants remain. Does NOT save.</summary>
        private async Task<WatchRoomLeaveResultDto> ReleaseSeatAsync(
            WatchRoom room,
            WatchRoomParticipant participant,
            System.Linq.Expressions.Expression<Func<WatchRoomParticipant, bool>> remainingPredicate)
        {
            var seat = participant.SeatNumber;
            participant.IsConnected = false;
            participant.ConnectionId = null;
            _participantRepository.Update(participant);

            room.LastActivityAt = DateTime.UtcNow;

            var remaining = await _participantRepository.CountAsync(remainingPredicate);
            var deactivated = false;
            if (remaining == 0)
            {
                room.IsActive = false;
                deactivated = true;
            }
            _roomRepository.Update(room);

            return new WatchRoomLeaveResultDto(room.Id, room.RoomCode, participant.UserId, seat, deactivated);
        }

        private async Task<WatchRoom> LoadActiveRoomAsync(string roomCode, bool enableTracking)
        {
            var code = Normalize(roomCode);
            var room = await _roomRepository.GetAsync(r => r.RoomCode == code, enableTracking: enableTracking);
            if (room is null)
                throw new KeyNotFoundException("Room not found.");
            if (!room.IsActive)
                throw new InvalidOperationException("This room is no longer active.");
            return room;
        }

        private static string Normalize(string roomCode) =>
            (roomCode ?? string.Empty).Trim().ToUpperInvariant();

        private static int FirstFreeSeat(IEnumerable<int> occupiedSeats, int maxSeats)
        {
            var taken = occupiedSeats.ToHashSet();
            for (var i = 0; i < maxSeats; i++)
                if (!taken.Contains(i)) return i;
            return -1;
        }

        private async Task<string> GenerateUniqueRoomCodeAsync()
        {
            for (var attempt = 0; attempt < 10; attempt++)
            {
                var code = RandomCode();
                if (!await _roomRepository.AnyAsync(r => r.RoomCode == code))
                    return code;
            }
            throw new InvalidOperationException("Could not allocate a unique room code. Please try again.");
        }

        private static string RandomCode()
        {
            var buffer = new char[CodeLength];
            for (var i = 0; i < CodeLength; i++)
                buffer[i] = CodeAlphabet[RandomNumberGenerator.GetInt32(CodeAlphabet.Length)];
            return new string(buffer);
        }

        private static WatchRoomParticipantDto MapParticipant(WatchRoomParticipant p) =>
            new(p.UserId, p.User?.UserName ?? string.Empty, p.User?.ProfilePictureUrl, p.SeatNumber, p.JoinedAt);
    }
}
