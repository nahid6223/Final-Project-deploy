using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.User;
using Movie.Application.Services.Internal.Interfaces;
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

        public FollowService(IUserFollowRepository followRepository, UserManager<AppUser> userManager, IQuestService questService)
        {
            _followRepository = followRepository;
            _userManager = userManager;
            _questService = questService;
        }

        public async Task FollowAsync(Guid followerId, Guid followingId)
        {
            if (followerId == followingId)
                throw new InvalidOperationException("Özünüzü izləyə bilməzsiniz.");

            var target = await _userManager.FindByIdAsync(followingId.ToString());
            if (target == null || target.IsDeleted)
                throw new KeyNotFoundException("İstifadəçi tapılmadı.");

            var exists = await _followRepository.AnyAsync(f => f.FollowerId == followerId && f.FollowingId == followingId);
            if (exists) return; // idempotent

            await _followRepository.AddAsync(new UserFollow { FollowerId = followerId, FollowingId = followingId });
            await _followRepository.SaveChangesAsync();

            // The FOLLOWED user just gained a follower → re-check their Followers-gained tiers.
            await _questService.EvaluateAsync(followingId, Movie.Domain.Enums.QuestTriggerType.FollowersGained);
        }

        public async Task UnfollowAsync(Guid followerId, Guid followingId)
        {
            var follow = await _followRepository.GetAsync(
                f => f.FollowerId == followerId && f.FollowingId == followingId, enableTracking: true);
            if (follow == null) return; // idempotent

            _followRepository.Delete(follow);
            await _followRepository.SaveChangesAsync();
        }

        public Task<bool> IsFollowingAsync(Guid followerId, Guid followingId) =>
            _followRepository.AnyAsync(f => f.FollowerId == followerId && f.FollowingId == followingId);

        public Task<int> GetFollowersCountAsync(Guid userId) =>
            _followRepository.CountAsync(f => f.FollowingId == userId);

        public Task<int> GetFollowingCountAsync(Guid userId) =>
            _followRepository.CountAsync(f => f.FollowerId == userId);

        public async Task<PagedResultDto<FollowUserDto>> GetFollowersAsync(Guid userId, Guid? viewerId, int page, int pageSize)
        {
            // Rows where this user is the followed one → the "other" user is the follower.
            return await BuildListAsync(
                predicate: f => f.FollowingId == userId,
                includeFollower: true,
                viewerId: viewerId,
                page: page,
                pageSize: pageSize);
        }

        public async Task<PagedResultDto<FollowUserDto>> GetFollowingAsync(Guid userId, Guid? viewerId, int page, int pageSize)
        {
            // Rows where this user is the follower → the "other" user is the one being followed.
            return await BuildListAsync(
                predicate: f => f.FollowerId == userId,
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

            // One query to learn which of these the viewer already follows.
            var viewerFollows = viewerId == null
                ? new HashSet<Guid>()
                : (await _followRepository
                    .GetAll(f => f.FollowerId == viewerId.Value && otherIds.Contains(f.FollowingId))
                    .Select(f => f.FollowingId)
                    .ToListAsync()).ToHashSet();

            var items = others
                .Select(u => new FollowUserDto(u.Id, u.UserName ?? string.Empty, u.ProfilePictureUrl, viewerFollows.Contains(u.Id)))
                .ToList();

            var totalPages = (int)Math.Ceiling(total / (double)pageSize);
            return new PagedResultDto<FollowUserDto>(items, total, page, pageSize, totalPages);
        }
    }
}
