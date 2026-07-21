using Movie.Application.Dtos.Notification;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Application.Services.External.Interfaces;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Social;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class NotificationService : INotificationService
    {
        private readonly INotificationRepository _notificationRepository;
        private readonly INotificationPusher _notificationPusher;

        public NotificationService(INotificationRepository notificationRepository, INotificationPusher notificationPusher)
        {
            _notificationRepository = notificationRepository;
            _notificationPusher = notificationPusher;
        }

        public async Task<List<GetNotificationDto>> GetByUserAsync(Guid userId)
        {
            var notifications = await _notificationRepository.GetAllAsync(
                predicate: n => n.UserId == userId,
                enableTracking: false);

            return notifications
                .OrderByDescending(n => n.CreatedAt)
                .Select(MapToDto)
                .ToList();
        }

        public async Task<int> GetUnreadCountAsync(Guid userId)
        {
            return await _notificationRepository.CountAsync(n => n.UserId == userId && !n.IsRead);
        }

        public async Task MarkAsReadAsync(Guid notificationId, Guid userId)
        {
            var notification = await _notificationRepository.GetByIdAsync(notificationId, enableTracking: true);

            if (notification is null)
                throw new KeyNotFoundException("Bildiriş tapılmadı.");

            if (notification.UserId != userId)
                throw new UnauthorizedAccessException("Bu bildiriş sizə aid deyil.");

            if (!notification.IsRead)
            {
                notification.IsRead = true;
                notification.ReadAt = DateTime.UtcNow;
                _notificationRepository.Update(notification);
                await _notificationRepository.SaveChangesAsync();
            }
        }

        public async Task MarkAllAsReadAsync(Guid userId)
        {
            var unread = await _notificationRepository.GetAllAsync(
                predicate: n => n.UserId == userId && !n.IsRead,
                enableTracking: true);

            foreach (var notification in unread)
            {
                notification.IsRead = true;
                notification.ReadAt = DateTime.UtcNow;
            }

            _notificationRepository.UpdateRange(unread);
            await _notificationRepository.SaveChangesAsync();
        }

        public async Task CreateAsync(CreateNotificationDto dto)
        {
            var notification = new Notification
            {
                UserId = dto.UserId,
                Type = dto.Type,
                Title = dto.Title,
                Message = dto.Message,
                ActionUrl = dto.ActionUrl,
                RelatedEntityId = dto.RelatedEntityId,
                IsRead = false
            };

            await _notificationRepository.AddAsync(notification);
            await _notificationRepository.SaveChangesAsync();

            await _notificationPusher.PushToUserAsync(dto.UserId, MapToDto(notification));
        }

        private static GetNotificationDto MapToDto(Notification n) => new(
            n.Id,
            n.Type,
            n.Title,
            n.Message,
            n.ActionUrl,
            n.RelatedEntityId,
            n.IsRead,
            n.ReadAt,
            n.CreatedAt
        );
    }
}
