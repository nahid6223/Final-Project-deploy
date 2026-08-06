using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Movie.Application.Dtos.Channel;
using Movie.Application.Dtos.Common;
using Movie.Domain.Enums;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IChannelService
    {
        // Proposals / approval
        Task<GetChannelDto> ProposeAsync(Guid userId, CreateChannelDto dto);
        Task<List<GetChannelDto>> GetPendingAsync(Guid? viewerId);
        Task ApproveAsync(Guid channelId);
        Task RejectAsync(Guid channelId);
        Task SetRecommendedAsync(Guid channelId); // toggle

        // Browsing / subscribing
        Task<List<GetChannelDto>> GetApprovedAsync(Guid? viewerId, string? search = null);
        Task<GetChannelDto?> GetByIdAsync(Guid channelId, Guid? viewerId);
        Task SubscribeAsync(Guid channelId, Guid userId);
        Task UnsubscribeAsync(Guid channelId, Guid userId);

        // Posts / reactions
        Task<GetChannelPostDto> CreatePostAsync(Guid channelId, Guid authorUserId, CreateChannelPostDto dto);
        Task<PagedResultDto<GetChannelPostDto>> GetPostsAsync(Guid channelId, Guid? viewerId, int page, int pageSize);
        Task<GetChannelPostDto> DeletePostAsync(Guid channelPostId, Guid userId);
        Task ReactAsync(Guid channelPostId, Guid userId, ReactionType type);
        Task UnreactAsync(Guid channelPostId, Guid userId);
    }
}
