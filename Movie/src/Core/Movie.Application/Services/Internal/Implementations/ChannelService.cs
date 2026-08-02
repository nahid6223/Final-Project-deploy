using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Movie.Application.Common;
using Movie.Application.Dtos.Channel;
using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.Notification;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Identity;
using Movie.Domain.Models.Social;

namespace Movie.Application.Services.Internal.Implementations
{
    public class ChannelService : IChannelService
    {
        private const string AdminRole = "Admin";

        private readonly IChannelRepository _channelRepository;
        private readonly IChannelPostRepository _postRepository;
        private readonly IChannelReactionRepository _reactionRepository;
        private readonly IChannelSubscriptionRepository _subscriptionRepository;
        private readonly UserManager<AppUser> _userManager;
        private readonly INotificationService _notificationService;

        public ChannelService(
            IChannelRepository channelRepository,
            IChannelPostRepository postRepository,
            IChannelReactionRepository reactionRepository,
            IChannelSubscriptionRepository subscriptionRepository,
            UserManager<AppUser> userManager,
            INotificationService notificationService)
        {
            _channelRepository = channelRepository;
            _postRepository = postRepository;
            _reactionRepository = reactionRepository;
            _subscriptionRepository = subscriptionRepository;
            _userManager = userManager;
            _notificationService = notificationService;
        }

        /* ------------------------------ Proposals ------------------------------ */

        public async Task<GetChannelDto> ProposeAsync(Guid userId, CreateChannelDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Name))
                throw new InvalidOperationException("Kanal adı boş ola bilməz.");

            var channel = new Channel
            {
                Name = dto.Name.Trim(),
                Description = dto.Description?.Trim(),
                CreatedByUserId = userId,
                Status = ChannelStatus.Pending
            };

            await _channelRepository.AddAsync(channel);
            await _channelRepository.SaveChangesAsync();

            // Notify all admins (except the proposer) that a proposal awaits review.
            var admins = await _userManager.GetUsersInRoleAsync(AdminRole);
            var adminDtos = admins
                .Where(a => a.Id != userId)
                .Select(a => new CreateNotificationDto(
                    a.Id, NotificationType.System,
                    "New channel proposal",
                    $"“{channel.Name}” is awaiting review.",
                    "/channels", channel.Id))
                .ToList();
            await _notificationService.CreateManyAsync(adminDtos);

            return await MapChannelAsync(channel, userId);
        }

        public async Task<List<GetChannelDto>> GetPendingAsync(Guid? viewerId)
        {
            var channels = await _channelRepository.GetAllAsync(
                predicate: c => c.Status == ChannelStatus.Pending,
                include: q => q.Include(c => c.CreatedByUser));

            var ordered = channels.OrderByDescending(c => c.CreatedAt).ToList();
            return await MapChannelsAsync(ordered, viewerId);
        }

        public async Task ApproveAsync(Guid channelId)
        {
            var channel = await GetTrackedAsync(channelId);
            channel.Status = ChannelStatus.Approved;
            _channelRepository.Update(channel);
            await _channelRepository.SaveChangesAsync();

            await _notificationService.CreateAsync(new CreateNotificationDto(
                channel.CreatedByUserId, NotificationType.System,
                "Channel approved",
                $"Your channel “{channel.Name}” is now live.",
                $"/channels/{channel.Id}", channel.Id));
        }

        public async Task RejectAsync(Guid channelId)
        {
            var channel = await GetTrackedAsync(channelId);
            channel.Status = ChannelStatus.Rejected;
            _channelRepository.Update(channel);
            await _channelRepository.SaveChangesAsync();

            await _notificationService.CreateAsync(new CreateNotificationDto(
                channel.CreatedByUserId, NotificationType.System,
                "Channel rejected",
                $"Your channel proposal “{channel.Name}” was not approved.",
                "/channels", channel.Id));
        }

        public async Task SetRecommendedAsync(Guid channelId)
        {
            var channel = await GetTrackedAsync(channelId);
            if (channel.Status != ChannelStatus.Approved)
                throw new InvalidOperationException("Yalnız təsdiqlənmiş kanal tövsiyə edilə bilər.");

            channel.IsRecommended = !channel.IsRecommended;
            _channelRepository.Update(channel);
            await _channelRepository.SaveChangesAsync();
        }

        /* ------------------------------ Browsing ------------------------------- */

        public async Task<List<GetChannelDto>> GetApprovedAsync(Guid? viewerId)
        {
            var channels = await _channelRepository.GetAllAsync(
                predicate: c => c.Status == ChannelStatus.Approved,
                include: q => q.Include(c => c.CreatedByUser));

            var ordered = channels
                .OrderByDescending(c => c.IsRecommended)
                .ThenByDescending(c => c.CreatedAt)
                .ToList();

            return await MapChannelsAsync(ordered, viewerId);
        }

        public async Task<GetChannelDto?> GetByIdAsync(Guid channelId, Guid? viewerId)
        {
            var channel = await _channelRepository.GetByIdAsync(
                channelId, include: q => q.Include(c => c.CreatedByUser));
            if (channel == null || channel.Status != ChannelStatus.Approved)
                return null;

            return await MapChannelAsync(channel, viewerId);
        }

        public async Task SubscribeAsync(Guid channelId, Guid userId)
        {
            var channel = await _channelRepository.GetByIdAsync(channelId);
            if (channel == null || channel.Status != ChannelStatus.Approved)
                throw new KeyNotFoundException("Kanal tapılmadı.");

            var exists = await _subscriptionRepository.AnyAsync(s => s.ChannelId == channelId && s.UserId == userId);
            if (exists) return; // idempotent — no auto-anything, one row per user+channel

            await _subscriptionRepository.AddAsync(new ChannelSubscription { ChannelId = channelId, UserId = userId });
            await _subscriptionRepository.SaveChangesAsync();
        }

        public async Task UnsubscribeAsync(Guid channelId, Guid userId)
        {
            var sub = await _subscriptionRepository.GetAsync(
                s => s.ChannelId == channelId && s.UserId == userId, enableTracking: true);
            if (sub == null) return;

            _subscriptionRepository.Delete(sub);
            await _subscriptionRepository.SaveChangesAsync();
        }

        /* -------------------------------- Posts -------------------------------- */

        public async Task<GetChannelPostDto> CreatePostAsync(Guid channelId, Guid authorUserId, CreateChannelPostDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Content))
                throw new InvalidOperationException("Post məzmunu boş ola bilməz.");

            var channel = await _channelRepository.GetByIdAsync(channelId);
            if (channel == null || channel.Status != ChannelStatus.Approved)
                throw new KeyNotFoundException("Kanal tapılmadı və ya təsdiqlənməyib.");

            var post = new ChannelPost
            {
                ChannelId = channelId,
                AuthorUserId = authorUserId,
                Content = dto.Content.Trim(),
                ImageUrl = dto.ImageUrl?.Trim()
            };

            await _postRepository.AddAsync(post);
            await _postRepository.SaveChangesAsync();

            // Fan out to subscribers (except the author).
            var subs = await _subscriptionRepository.GetAllAsync(s => s.ChannelId == channelId && s.UserId != authorUserId);
            var notifications = subs.Select(s => new CreateNotificationDto(
                s.UserId, NotificationType.System,
                $"New post in {channel.Name}",
                dto.Content.Trim().Length > 80 ? dto.Content.Trim()[..80] + "…" : dto.Content.Trim(),
                $"/channels/{channelId}", channelId)).ToList();
            await _notificationService.CreateManyAsync(notifications);

            var created = await _postRepository.GetByIdAsync(post.Id, include: q => q.Include(p => p.AuthorUser).Include(p => p.Reactions));
            return MapPost(created!, authorUserId);
        }

        public async Task<PagedResultDto<GetChannelPostDto>> GetPostsAsync(Guid channelId, Guid? viewerId, int page, int pageSize)
        {
            var posts = await _postRepository.GetAllAsync(
                predicate: p => p.ChannelId == channelId,
                include: q => q.Include(p => p.AuthorUser).Include(p => p.Reactions));

            var dtos = posts
                .OrderByDescending(p => p.CreatedAt)
                .Select(p => MapPost(p, viewerId))
                .ToList();

            return PaginationHelper.ToPaged(dtos, page, pageSize);
        }

        public async Task ReactAsync(Guid channelPostId, Guid userId)
        {
            var post = await _postRepository.GetByIdAsync(channelPostId);
            if (post == null) throw new KeyNotFoundException("Post tapılmadı.");

            var exists = await _reactionRepository.AnyAsync(r => r.ChannelPostId == channelPostId && r.UserId == userId);
            if (exists) return; // idempotent

            await _reactionRepository.AddAsync(new ChannelReaction { ChannelPostId = channelPostId, UserId = userId });
            await _reactionRepository.SaveChangesAsync();
        }

        public async Task UnreactAsync(Guid channelPostId, Guid userId)
        {
            var reaction = await _reactionRepository.GetAsync(
                r => r.ChannelPostId == channelPostId && r.UserId == userId, enableTracking: true);
            if (reaction == null) return;

            _reactionRepository.Delete(reaction);
            await _reactionRepository.SaveChangesAsync();
        }

        /* ------------------------------- Helpers ------------------------------- */

        private async Task<Channel> GetTrackedAsync(Guid channelId)
        {
            var channel = await _channelRepository.GetByIdAsync(channelId, enableTracking: true);
            if (channel == null) throw new KeyNotFoundException("Kanal tapılmadı.");
            return channel;
        }

        private async Task<List<GetChannelDto>> MapChannelsAsync(List<Channel> channels, Guid? viewerId)
        {
            var result = new List<GetChannelDto>(channels.Count);
            foreach (var c in channels)
                result.Add(await MapChannelAsync(c, viewerId));
            return result;
        }

        private async Task<GetChannelDto> MapChannelAsync(Channel channel, Guid? viewerId)
        {
            var subscribersCount = await _subscriptionRepository.CountAsync(s => s.ChannelId == channel.Id);
            var isSubscribedByMe = viewerId != null
                && await _subscriptionRepository.AnyAsync(s => s.ChannelId == channel.Id && s.UserId == viewerId.Value);

            return new GetChannelDto(
                channel.Id,
                channel.Name,
                channel.Description,
                channel.Status,
                channel.IsRecommended,
                channel.CreatedByUserId,
                channel.CreatedByUser?.UserName ?? string.Empty,
                subscribersCount,
                isSubscribedByMe,
                channel.CreatedAt);
        }

        private static GetChannelPostDto MapPost(ChannelPost p, Guid? viewerId)
        {
            var reactions = p.Reactions ?? new List<ChannelReaction>();
            return new GetChannelPostDto(
                p.Id,
                p.ChannelId,
                p.AuthorUserId,
                p.AuthorUser?.UserName ?? string.Empty,
                p.AuthorUser?.ProfilePictureUrl,
                p.Content,
                p.ImageUrl,
                reactions.Count,
                viewerId != null && reactions.Any(r => r.UserId == viewerId.Value),
                p.CreatedAt);
        }
    }
}
