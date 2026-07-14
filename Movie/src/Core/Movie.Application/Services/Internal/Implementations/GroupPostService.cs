using Microsoft.EntityFrameworkCore;
using Movie.Application.Dtos.GroupPost;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Social;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class GroupPostService : IGroupPostService
    {
        private readonly IGroupPostRepository _postRepository;
        private readonly IGroupMemberRepository _groupMemberRepository;

        public GroupPostService(IGroupPostRepository postRepository, IGroupMemberRepository groupMemberRepository)
        {
            _postRepository = postRepository;
            _groupMemberRepository = groupMemberRepository;
        }

        public async Task<List<GetGroupPostDto>> GetByGroupAsync(Guid groupId)
        {
            var posts = await _postRepository.GetAllAsync(
                predicate: p => p.GroupId == groupId,
                include: q => q.Include(p => p.User)
                                .Include(p => p.Comments)
                                .Include(p => p.Reactions),
                enableTracking: false);

            return posts.OrderByDescending(p => p.CreatedAt).Select(MapToDto).ToList();
        }

        public async Task<GetGroupPostDto> GetByIdAsync(Guid postId)
        {
            var post = await _postRepository.GetAsync(
                p => p.Id == postId,
                include: q => q.Include(p => p.User)
                                .Include(p => p.Comments)
                                .Include(p => p.Reactions),
                enableTracking: false);

            if (post is null)
                throw new KeyNotFoundException("Paylaşım tapılmadı.");

            return MapToDto(post);
        }

        public async Task<GetGroupPostDto> CreateAsync(Guid groupId, Guid userId, CreateGroupPostDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Content) && string.IsNullOrWhiteSpace(dto.MediaUrl))
                throw new InvalidOperationException("Paylaşımda mətn və ya media olmalıdır.");

            var isMember = await _groupMemberRepository.AnyAsync(gm => gm.GroupId == groupId && gm.UserId == userId);
            if (!isMember)
                throw new UnauthorizedAccessException("Yalnız qrup üzvləri paylaşım edə bilər.");

            var post = new GroupPost
            {
                GroupId = groupId,
                UserId = userId,
                Content = dto.Content,
                MediaUrl = dto.MediaUrl,
                MediaType = dto.MediaType
            };

            await _postRepository.AddAsync(post);
            await _postRepository.SaveChangesAsync();

            return await GetByIdAsync(post.Id);
        }

        public async Task<GetGroupPostDto> UpdateAsync(Guid postId, Guid requestingUserId, UpdateGroupPostDto dto)
        {
            var post = await _postRepository.GetByIdAsync(postId, enableTracking: true);

            if (post is null)
                throw new KeyNotFoundException("Paylaşım tapılmadı.");

            if (post.UserId != requestingUserId)
                throw new UnauthorizedAccessException("Yalnız paylaşımı yazan onu redaktə edə bilər.");

            if (dto.Content != null) post.Content = dto.Content;
            if (dto.MediaUrl != null) post.MediaUrl = dto.MediaUrl;
            if (dto.MediaType != null) post.MediaType = dto.MediaType;

            _postRepository.Update(post);
            await _postRepository.SaveChangesAsync();

            return await GetByIdAsync(post.Id);
        }

        public async Task DeleteAsync(Guid postId, Guid requestingUserId)
        {
            var post = await _postRepository.GetByIdAsync(postId, enableTracking: true);

            if (post is null)
                throw new KeyNotFoundException("Paylaşım tapılmadı.");

            var requesterMembership = await _groupMemberRepository.GetAsync(
                gm => gm.GroupId == post.GroupId && gm.UserId == requestingUserId);

            var isOwnerOrModerator = requesterMembership != null &&
                (requesterMembership.Role == GroupMemberRole.Owner || requesterMembership.Role == GroupMemberRole.Moderator);

            if (post.UserId != requestingUserId && !isOwnerOrModerator)
                throw new UnauthorizedAccessException("Bu paylaşımı silmək icazəniz yoxdur.");

            _postRepository.Delete(post);
            await _postRepository.SaveChangesAsync();
        }

        private static GetGroupPostDto MapToDto(GroupPost p) => new(
            p.Id,
            p.GroupId,
            p.UserId,
            p.User?.UserName ?? string.Empty,
            p.User?.ProfilePictureUrl,
            p.Content,
            p.MediaUrl,
            p.MediaType,
            p.Comments?.Count ?? 0,
            p.Reactions?.Count ?? 0,
            p.CreatedAt
        );
    }
}
