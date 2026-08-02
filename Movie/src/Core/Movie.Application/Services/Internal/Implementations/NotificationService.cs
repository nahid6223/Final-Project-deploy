using Microsoft.AspNetCore.Identity;
using Movie.Application.Dtos.Notification;
using Movie.Application.Services.External.Interfaces;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Identity;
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
        private readonly UserManager<AppUser> _userManager;

        public NotificationService(
            INotificationRepository notificationRepository,
            INotificationPusher notificationPusher,
            UserManager<AppUser> userManager)
        {
            _notificationRepository = notificationRepository;
            _notificationPusher = notificationPusher;
            _userManager = userManager;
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

            // Canlı (SignalR) push YALNIZ istifadəçi bu bildiriş növünü istəyirsə göndərilir.
            // Bildiriş özü, seçimdən asılı olmayaraq, HƏMİŞƏ DB-yə yazılır və
            // Bildirişlər siyahısında (GetByUserAsync) görünəcək.
            var isPushAllowed = await IsNotificationAllowedAsync(dto.UserId, dto.Type);
            if (isPushAllowed)
            {
                await _notificationPusher.PushToUserAsync(dto.UserId, MapToDto(notification));
            }
        }

        public async Task CreateManyAsync(IEnumerable<CreateNotificationDto> dtos)
        {
            var list = dtos.ToList();
            if (list.Count == 0) return;

            var notifications = list.Select(dto => new Notification
            {
                UserId = dto.UserId,
                Type = dto.Type,
                Title = dto.Title,
                Message = dto.Message,
                ActionUrl = dto.ActionUrl,
                RelatedEntityId = dto.RelatedEntityId,
                IsRead = false
            }).ToList();

            await _notificationRepository.AddRangeAsync(notifications);
            await _notificationRepository.SaveChangesAsync();

            // Live push to each recipient who allows this type (DB write already happened).
            foreach (var notification in notifications)
            {
                if (await IsNotificationAllowedAsync(notification.UserId, notification.Type))
                    await _notificationPusher.PushToUserAsync(notification.UserId, MapToDto(notification));
            }
        }

        private async Task<bool> IsNotificationAllowedAsync(Guid userId, NotificationType type)
        {
            // System bildirişləri həmişə göndərilir, bağlana bilməz
            if (type == NotificationType.System)
                return true;

            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null)
                return false;

            return type switch
            {
                NotificationType.StreakReminder => user.NotifyStreakReminder,
                NotificationType.StreakLost => user.NotifyStreakLost,
                NotificationType.GroupPost => user.NotifyGroupPost,
                NotificationType.GroupComment => user.NotifyGroupComment,
                NotificationType.DuelResult => user.NotifyDuelResult,
                NotificationType.WeeklyMovieResult => user.NotifyWeeklyMovieResult,
                NotificationType.CountryUnlocked => user.NotifyCountryUnlocked,
                _ => true
            };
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
