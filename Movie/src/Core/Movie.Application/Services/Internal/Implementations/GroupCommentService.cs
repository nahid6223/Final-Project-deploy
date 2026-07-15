using Microsoft.EntityFrameworkCore;
using Movie.Application.Dtos.GroupComment;
using Movie.Application.Dtos.Notification;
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
    public class GroupCommentService : IGroupCommentService
    {
        private readonly IGroupCommentRepository _commentRepository;
        private readonly IGroupPostRepository _postRepository;
        private readonly IGroupMemberRepository _groupMemberRepository;
        private readonly INotificationService _notificationService;

        public GroupCommentService(
            IGroupCommentRepository commentRepository,
            IGroupPostRepository postRepository,
            IGroupMemberRepository groupMemberRepository,
            INotificationService notificationService)
        {
            _commentRepository = commentRepository;
            _postRepository = postRepository;
            _groupMemberRepository = groupMemberRepository;
            _notificationService = notificationService;
        }

        public async Task<List<GetGroupCommentDto>> GetByPostAsync(Guid postId)
        {
            var comments = await _commentRepository.GetAllAsync(
                predicate: c => c.GroupPostId == postId,
                include: q => q.Include(c => c.User).Include(c => c.Reactions),
                enableTracking: false);

            return comments.OrderBy(c => c.CreatedAt).Select(MapToDto).ToList();
        }

        public async Task<GetGroupCommentDto> CreateAsync(Guid postId, Guid userId, CreateGroupCommentDto dto)
        {
            var post = await _postRepository.GetByIdAsync(postId);
            if (post is null)
                throw new KeyNotFoundException("Paylaşım tapılmadı.");

            var isMember = await _groupMemberRepository.AnyAsync(gm => gm.GroupId == post.GroupId && gm.UserId == userId);
            if (!isMember)
                throw new UnauthorizedAccessException("Yalnız qrup üzvləri şərh yaza bilər.");

            var comment = new GroupComment
            {
                GroupPostId = postId,
                UserId = userId,
                Content = dto.Content
            };

            await _commentRepository.AddAsync(comment);
            await _commentRepository.SaveChangesAsync();

            if (post.UserId != userId)
            {
                var commentAuthor = await _commentRepository.GetByIdAsync(
                    comment.Id,
                    include: q => q.Include(c => c.User),
                    enableTracking: false);

                var authorName = commentAuthor?.User?.UserName ?? "Bir istifadəçi";
                var contentPreview = dto.Content.Length > 50 ? dto.Content.Substring(0, 50) + "..." : dto.Content;

                await _notificationService.CreateAsync(new CreateNotificationDto(
                    post.UserId,
                    NotificationType.GroupComment,
                    "Yeni şərh",
                    $"{authorName} paylaşımınıza şərh yazdı: \"{contentPreview}\"",
                    $"/posts/{postId}",
                    postId
                ));
            }

            var created = await _commentRepository.GetByIdAsync(
                comment.Id,
                include: q => q.Include(c => c.User).Include(c => c.Reactions),
                enableTracking: false);

            return MapToDto(created!);
        }

        public async Task DeleteAsync(Guid commentId, Guid requestingUserId)
        {
            var comment = await _commentRepository.GetByIdAsync(commentId, enableTracking: true);
            if (comment is null)
                throw new KeyNotFoundException("Şərh tapılmadı.");

            var post = await _postRepository.GetByIdAsync(comment.GroupPostId);
            var requesterMembership = await _groupMemberRepository.GetAsync(
                gm => gm.GroupId == post!.GroupId && gm.UserId == requestingUserId);

            var isOwnerOrModerator = requesterMembership != null &&
                (requesterMembership.Role == GroupMemberRole.Owner || requesterMembership.Role == GroupMemberRole.Moderator);

            if (comment.UserId != requestingUserId && !isOwnerOrModerator)
                throw new UnauthorizedAccessException("Bu şərhi silmək icazəniz yoxdur.");

            _commentRepository.Delete(comment);
            await _commentRepository.SaveChangesAsync();
        }

        private static GetGroupCommentDto MapToDto(GroupComment c) => new(
            c.Id,
            c.GroupPostId,
            c.UserId,
            c.User?.UserName ?? string.Empty,
            c.User?.ProfilePictureUrl,
            c.Content,
            c.Reactions?.Count ?? 0,
            c.CreatedAt
        );
    }
}
