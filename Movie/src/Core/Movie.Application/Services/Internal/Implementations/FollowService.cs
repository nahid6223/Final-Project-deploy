using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.Notification;
using Movie.Application.Dtos.User;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Identity;
using Movie.Domain.Models.Social;

namespace Movie.Application.Services.Internal.Implementations
{
    public class FollowService : IFollowService
    {
        private readonly IUserFollowRepository _followRepository;
        private readonly UserManager<AppUser> _userManager;
        private readonly IQuestService _questService;
        private readonly INotificationService _notificationService;

        public FollowService(
            IUserFollowRepository followRepository,
            UserManager<AppUser> userManager,
            IQuestService questService,
            INotificationService notificationService)
        {
            _followRepository = followRepository;
            _userManager = userManager;
            _questService = questService;
            _notificationService = notificationService;
        }

        public async Task<FollowResultDto> FollowAsync(Guid followerId, Guid followingId)
        {
            if (followerId == followingId)
                throw new InvalidOperationException("Özünüzü izləyə bilməzsiniz.");

            var target = await _userManager.FindByIdAsync(followingId.ToString());
            if (target == null || target.IsDeleted)
                throw new KeyNotFoundException("İstifadəçi tapılmadı.");

            var existing = await _followRepository.GetAsync(
                f => f.FollowerId == followerId && f.FollowingId == followingId);
            if (existing != null) // idempotent — report the current state, don't duplicate.
                return new FollowResultDto(StatusString(existing.Status));

            // PRIVATE profiles require approval: create a pending REQUEST, no access yet.
            // PUBLIC profiles are followed instantly.
            var status = target.IsPrivate ? FollowStatus.Pending : FollowStatus.Accepted;

            await _followRepository.AddAsync(new UserFollow
            {
                FollowerId = followerId,
                FollowingId = followingId,
                Status = status,
                RespondedAt = status == FollowStatus.Accepted ? DateTime.UtcNow : null
            });
            await _followRepository.SaveChangesAsync();

            if (status == FollowStatus.Accepted)
            {
                // The FOLLOWED user just gained a follower → re-check their Followers-gained tiers.
                await _questService.EvaluateAsync(followingId, QuestTriggerType.FollowersGained);
            }
            else
            {
                // Let the private profile's owner see + act on the incoming request.
                var follower = await _userManager.FindByIdAsync(followerId.ToString());
                await _notificationService.CreateAsync(new CreateNotificationDto(
                    followingId,
                    NotificationType.FollowRequest,
                    "New follow request",
                    $"{follower?.UserName ?? "Someone"} wants to follow you.",
                    "/profile?requests=1",
                    followerId));
            }

            return new FollowResultDto(StatusString(status));
        }

        public async Task UnfollowAsync(Guid followerId, Guid followingId)
        {
            // Removes an accepted follow OR a still-pending request (i.e. "cancel request").
            var follow = await _followRepository.GetAsync(
                f => f.FollowerId == followerId && f.FollowingId == followingId, enableTracking: true);
            if (follow == null) return; // idempotent

            _followRepository.Delete(follow);
            await _followRepository.SaveChangesAsync();
        }

        public Task<bool> IsFollowingAsync(Guid followerId, Guid followingId) =>
            _followRepository.AnyAsync(f =>
                f.FollowerId == followerId &&
                f.FollowingId == followingId &&
                f.Status == FollowStatus.Accepted);

        public Task<bool> HasPendingRequestAsync(Guid followerId, Guid followingId) =>
            _followRepository.AnyAsync(f =>
                f.FollowerId == followerId &&
                f.FollowingId == followingId &&
                f.Status == FollowStatus.Pending);

        public async Task AcceptRequestAsync(Guid targetUserId, Guid requesterId)
        {
            var request = await _followRepository.GetAsync(
                f => f.FollowerId == requesterId &&
                     f.FollowingId == targetUserId &&
                     f.Status == FollowStatus.Pending,
                enableTracking: true);
            if (request == null)
                throw new KeyNotFoundException("Follow request not found.");

            request.Status = FollowStatus.Accepted;
            request.RespondedAt = DateTime.UtcNow;
            _followRepository.Update(request);
            await _followRepository.SaveChangesAsync();

            // Now a real follower → re-check the target's Followers-gained tiers.
            await _questService.EvaluateAsync(targetUserId, QuestTriggerType.FollowersGained);

            // Tell the requester their request went through.
            var target = await _userManager.FindByIdAsync(targetUserId.ToString());
            await _notificationService.CreateAsync(new CreateNotificationDto(
                requesterId,
                NotificationType.FollowAccepted,
                "Follow request accepted",
                $"{target?.UserName ?? "Someone"} accepted your follow request.",
                $"/users/{targetUserId}",
                targetUserId));
        }

        public async Task RejectRequestAsync(Guid targetUserId, Guid requesterId)
        {
            var request = await _followRepository.GetAsync(
                f => f.FollowerId == requesterId &&
                     f.FollowingId == targetUserId &&
                     f.Status == FollowStatus.Pending,
                enableTracking: true);
            if (request == null) return; // idempotent — nothing to reject

            _followRepository.Delete(request);
            await _followRepository.SaveChangesAsync();
        }

        public async Task<PagedResultDto<FollowRequestDto>> GetIncomingRequestsAsync(Guid userId, int page, int pageSize)
        {
            if (page < 1) page = 1;
            if (pageSize < 1) pageSize = 20;

            var query = _followRepository.GetAll(
                predicate: f => f.FollowingId == userId && f.Status == FollowStatus.Pending,
                include: q => q.Include(f => f.Follower));

            var total = await query.CountAsync();

            var rows = await query
                .OrderByDescending(f => f.CreatedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var items = rows
                .Select(f => new FollowRequestDto(
                    f.Follower.Id,
                    f.Follower.UserName ?? string.Empty,
                    f.Follower.ProfilePictureUrl,
                    f.CreatedAt))
                .ToList();

            var totalPages = (int)Math.Ceiling(total / (double)pageSize);
            return new PagedResultDto<FollowRequestDto>(items, total, page, pageSize, totalPages);
        }

        public Task<int> GetPendingRequestCountAsync(Guid userId) =>
            _followRepository.CountAsync(f => f.FollowingId == userId && f.Status == FollowStatus.Pending);

        public Task<int> GetFollowersCountAsync(Guid userId) =>
            _followRepository.CountAsync(f => f.FollowingId == userId && f.Status == FollowStatus.Accepted);

        public Task<int> GetFollowingCountAsync(Guid userId) =>
            _followRepository.CountAsync(f => f.FollowerId == userId && f.Status == FollowStatus.Accepted);

        public async Task<PagedResultDto<FollowUserDto>> GetFollowersAsync(Guid userId, Guid? viewerId, int page, int pageSize)
        {
            // Rows where this user is the followed one → the "other" user is the follower.
            return await BuildListAsync(
                predicate: f => f.FollowingId == userId && f.Status == FollowStatus.Accepted,
                includeFollower: true,
                viewerId: viewerId,
                page: page,
                pageSize: pageSize);
        }

        public async Task<PagedResultDto<FollowUserDto>> GetFollowingAsync(Guid userId, Guid? viewerId, int page, int pageSize)
        {
            // Rows where this user is the follower → the "other" user is the one being followed.
            return await BuildListAsync(
                predicate: f => f.FollowerId == userId && f.Status == FollowStatus.Accepted,
                includeFollower: false,
                viewerId: viewerId,
                page: page,
                pageSize: pageSize);
        }

        private async Task<PagedResultDto<FollowUserDto>> BuildListAsync(
            System.Linq.Expressions.Expression<Func<UserFollow, bool>> predicate,
            bool includeFollower,
            Guid? viewerId,
            int page,
            int pageSize)
        {
            if (page < 1) page = 1;
            if (pageSize < 1) pageSize = 20;

            var query = _followRepository.GetAll(
                predicate: predicate,
                include: q => q.Include(f => f.Follower).Include(f => f.Following));

            var total = await query.CountAsync();

            var rows = await query
                .OrderByDescending(f => f.CreatedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            // The "other" user in each row (follower for a followers list, following otherwise).
            var others = rows
                .Select(f => includeFollower ? f.Follower : f.Following)
                .ToList();
            var otherIds = others.Select(u => u.Id).ToList();

            // One query to learn which of these the viewer already follows (accepted only).
            var viewerFollows = viewerId == null
                ? new HashSet<Guid>()
                : (await _followRepository
                    .GetAll(f => f.FollowerId == viewerId.Value
                        && f.Status == FollowStatus.Accepted
                        && otherIds.Contains(f.FollowingId))
                    .Select(f => f.FollowingId)
                    .ToListAsync()).ToHashSet();

            var items = others
                .Select(u => new FollowUserDto(u.Id, u.UserName ?? string.Empty, u.ProfilePictureUrl, viewerFollows.Contains(u.Id)))
                .ToList();

            var totalPages = (int)Math.Ceiling(total / (double)pageSize);
            return new PagedResultDto<FollowUserDto>(items, total, page, pageSize, totalPages);
        }

        private static string StatusString(FollowStatus status) =>
            status == FollowStatus.Accepted ? "accepted" : "pending";
    }
}
