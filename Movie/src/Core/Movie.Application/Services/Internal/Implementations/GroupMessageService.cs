using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Movie.Application.Common;
using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.Group;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Social;

namespace Movie.Application.Services.Internal.Implementations
{
    public class GroupMessageService : IGroupMessageService
    {
        private readonly IGroupMessageRepository _messageRepository;
        private readonly IGroupMemberService _groupMemberService;

        public GroupMessageService(IGroupMessageRepository messageRepository, IGroupMemberService groupMemberService)
        {
            _messageRepository = messageRepository;
            _groupMemberService = groupMemberService;
        }

        public async Task<GetGroupMessageDto> SendAsync(Guid groupId, Guid senderId, SendGroupMessageDto dto)
        {
            var role = await _groupMemberService.GetRoleAsync(groupId, senderId);
            if (role is null)
                throw new UnauthorizedAccessException("Yalnız qrup üzvləri mesaj göndərə bilər.");

            var hasContent = !string.IsNullOrWhiteSpace(dto.Content);
            var hasMedia = !string.IsNullOrWhiteSpace(dto.ImageUrl) || !string.IsNullOrWhiteSpace(dto.VideoUrl);
            if (!hasContent && !hasMedia)
                throw new InvalidOperationException("Mesaj boş ola bilməz.");

            var message = new GroupMessage
            {
                GroupId = groupId,
                SenderId = senderId,
                Content = string.IsNullOrWhiteSpace(dto.Content) ? null : dto.Content.Trim(),
                ImageUrl = string.IsNullOrWhiteSpace(dto.ImageUrl) ? null : dto.ImageUrl.Trim(),
                VideoUrl = string.IsNullOrWhiteSpace(dto.VideoUrl) ? null : dto.VideoUrl.Trim()
            };

            await _messageRepository.AddAsync(message);
            await _messageRepository.SaveChangesAsync();

            var created = await _messageRepository.GetByIdAsync(message.Id, include: q => q.Include(m => m.Sender));
            return MapToDto(created!);
        }

        public async Task<PagedResultDto<GetGroupMessageDto>> GetHistoryAsync(Guid groupId, Guid viewerId, int page, int pageSize)
        {
            var role = await _groupMemberService.GetRoleAsync(groupId, viewerId);
            if (role is null)
                throw new UnauthorizedAccessException("Yalnız qrup üzvləri söhbəti görə bilər.");

            var messages = await _messageRepository.GetAllAsync(
                predicate: m => m.GroupId == groupId,
                include: q => q.Include(m => m.Sender).Include(m => m.DeletedByUser),
                enableTracking: false);

            var dtos = messages
                .OrderByDescending(m => m.CreatedAt)   // newest first; frontend reverses for display
                .Select(MapToDto)
                .ToList();

            return PaginationHelper.ToPaged(dtos, page, pageSize);
        }

        public async Task<GetGroupMessageDto> DeleteAsync(Guid messageId, Guid userId)
        {
            var message = await _messageRepository.GetByIdAsync(
                messageId, include: q => q.Include(m => m.Sender), enableTracking: true);
            if (message is null)
                throw new KeyNotFoundException("Mesaj tapılmadı.");

            if (message.SenderId != userId)
            {
                // Not the author — must be an owner/moderator of this group.
                var role = await _groupMemberService.GetRoleAsync(message.GroupId, userId);
                if (role is null || role < GroupMemberRole.Moderator)
                    throw new UnauthorizedAccessException("Bu mesajı silmək icazəniz yoxdur.");
            }

            message.IsDeleted = true;
            message.DeletedByUserId = userId;
            message.UpdatedAt = DateTime.UtcNow;
            _messageRepository.Update(message);
            await _messageRepository.SaveChangesAsync();

            // Reload with the deleter's user so the DTO/broadcast carries their name.
            var deleted = await _messageRepository.GetByIdAsync(
                messageId, include: q => q.Include(m => m.Sender).Include(m => m.DeletedByUser));
            return MapToDto(deleted!);
        }

        private static GetGroupMessageDto MapToDto(GroupMessage m) => new(
            m.Id,
            m.GroupId,
            m.SenderId,
            m.Sender?.UserName ?? string.Empty,
            m.Sender?.ProfilePictureUrl,
            // Deleted messages carry no content — the client shows a placeholder.
            m.IsDeleted ? null : m.Content,
            m.IsDeleted ? null : m.ImageUrl,
            m.IsDeleted ? null : m.VideoUrl,
            m.IsDeleted,
            m.IsDeleted ? m.DeletedByUser?.UserName : null,
            m.CreatedAt
        );
    }
}
