using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Movie.Application.Common;
using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.Group;
using Movie.Application.Dtos.Notification;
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
        private readonly IGroupModerationService _moderationService;
        private readonly INotificationService _notificationService;
        private readonly IQuestService _questService;

        // How many characters of the quoted message to denormalize into the reply preview.
        private const int ReplyExcerptLength = 120;

        // A mention is "@" followed by username characters. The frontend highlights
        // using the same rule, so keep the two in sync.
        private static readonly Regex MentionRegex = new(@"@([A-Za-z0-9_]+)", RegexOptions.Compiled);

        public GroupMessageService(
            IGroupMessageRepository messageRepository,
            IGroupMemberService groupMemberService,
            IGroupModerationService moderationService,
            INotificationService notificationService,
            IQuestService questService)
        {
            _messageRepository = messageRepository;
            _groupMemberService = groupMemberService;
            _moderationService = moderationService;
            _notificationService = notificationService;
            _questService = questService;
        }

        public async Task<GetGroupMessageDto> SendAsync(Guid groupId, Guid senderId, SendGroupMessageDto dto)
        {
            var role = await _groupMemberService.GetRoleAsync(groupId, senderId);
            if (role is null)
                throw new UnauthorizedAccessException("Yalnız qrup üzvləri mesaj göndərə bilər.");

            var ban = await _moderationService.GetActiveBanAsync(groupId, senderId);
            if (ban is not null)
            {
                var total = TimeSpanFormatter.Humanize(ban.BannedUntil - ban.BannedAt);
                var remaining = TimeSpanFormatter.Humanize(ban.BannedUntil - DateTime.UtcNow);
                throw new UnauthorizedAccessException($"You received a {total} ban. Time remaining: {remaining}.");
            }

            var hasContent = !string.IsNullOrWhiteSpace(dto.Content);
            var hasMedia = !string.IsNullOrWhiteSpace(dto.ImageUrl) || !string.IsNullOrWhiteSpace(dto.VideoUrl);
            if (!hasContent && !hasMedia)
                throw new InvalidOperationException("Mesaj boş ola bilməz.");

            // Only accept a reply target that belongs to this same group.
            Guid? replyToId = null;
            if (dto.ReplyToMessageId is Guid rid)
            {
                var target = await _messageRepository.GetByIdAsync(rid);
                if (target is not null && target.GroupId == groupId)
                    replyToId = rid;
            }

            var content = string.IsNullOrWhiteSpace(dto.Content) ? null : dto.Content.Trim();

            var message = new GroupMessage
            {
                GroupId = groupId,
                SenderId = senderId,
                Content = content,
                ImageUrl = string.IsNullOrWhiteSpace(dto.ImageUrl) ? null : dto.ImageUrl.Trim(),
                VideoUrl = string.IsNullOrWhiteSpace(dto.VideoUrl) ? null : dto.VideoUrl.Trim(),
                ReplyToMessageId = replyToId
            };

            await _messageRepository.AddAsync(message);
            await _messageRepository.SaveChangesAsync();

            var created = await _messageRepository.GetByIdAsync(
                message.Id,
                include: q => q
                    .Include(m => m.Sender)
                    .Include(m => m.ReplyToMessage).ThenInclude(r => r!.Sender));

            // Fire @mention notifications through the existing notification path.
            await NotifyMentionsAsync(groupId, senderId, created!, content);

            // "Write first comment" one-time quest (first group message).
            await _questService.EvaluateAsync(senderId, QuestTriggerType.FirstComment);

            return MapToDto(created!);
        }

        public async Task<PagedResultDto<GetGroupMessageDto>> GetHistoryAsync(Guid groupId, Guid viewerId, int page, int pageSize)
        {
            var role = await _groupMemberService.GetRoleAsync(groupId, viewerId);
            if (role is null)
                throw new UnauthorizedAccessException("Yalnız qrup üzvləri söhbəti görə bilər.");

            // Banned members may still READ history (and receive live messages) — only
            // sending is blocked (see SendAsync). Do not throw here, or the client would
            // treat the 401 as a session expiry and log the user out.

            var messages = await _messageRepository.GetAllAsync(
                predicate: m => m.GroupId == groupId,
                include: q => q
                    .Include(m => m.Sender)
                    .Include(m => m.DeletedByUser)
                    .Include(m => m.ReplyToMessage).ThenInclude(r => r!.Sender),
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
                messageId,
                include: q => q
                    .Include(m => m.Sender)
                    .Include(m => m.DeletedByUser)
                    .Include(m => m.ReplyToMessage).ThenInclude(r => r!.Sender));
            return MapToDto(deleted!);
        }

        /// <summary>Parse "@Username" tokens, match them (case-insensitively) against current
        /// group members, and notify each mentioned user (except the sender) via the existing
        /// notification pipeline. Silent no-op when there's no text or no matches.</summary>
        private async Task NotifyMentionsAsync(Guid groupId, Guid senderId, GroupMessage message, string? content)
        {
            if (string.IsNullOrWhiteSpace(content)) return;

            var tokens = MentionRegex.Matches(content)
                .Select(m => m.Groups[1].Value)
                .ToHashSet(StringComparer.OrdinalIgnoreCase);
            if (tokens.Count == 0) return;

            var members = await _groupMemberService.GetMembersAsync(groupId);
            var senderName = message.Sender?.UserName ?? "Someone";

            var recipients = members
                .Where(m => m.UserId != senderId && tokens.Contains(m.Username))
                .Select(m => new CreateNotificationDto(
                    m.UserId,
                    NotificationType.GroupComment,
                    "You were mentioned",
                    $"{senderName} mentioned you in a group chat.",
                    $"/groups/{groupId}",
                    message.Id))
                .ToList();

            if (recipients.Count > 0)
                await _notificationService.CreateManyAsync(recipients);
        }

        private static GetGroupMessageDto MapToDto(GroupMessage m)
        {
            var reply = m.ReplyToMessage;
            return new(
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
                m.CreatedAt,
                reply is null ? null : reply.Id,
                reply?.Sender?.UserName,
                // Denormalized excerpt of the quoted message (null when the original was deleted).
                reply is null || reply.IsDeleted ? null : Excerpt(reply.Content),
                reply is not null && reply.IsDeleted
            );
        }

        private static string? Excerpt(string? content)
        {
            if (string.IsNullOrWhiteSpace(content)) return null;
            var trimmed = content.Trim();
            return trimmed.Length <= ReplyExcerptLength
                ? trimmed
                : trimmed[..ReplyExcerptLength].TrimEnd() + "…";
        }
    }
}
