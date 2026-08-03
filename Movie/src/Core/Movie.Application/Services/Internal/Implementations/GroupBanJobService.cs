using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Movie.Application.Dtos.Notification;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Interfaces.Repositories;

namespace Movie.Application.Services.Internal.Implementations
{
    public class GroupBanJobService : IGroupBanJobService
    {
        private readonly IGroupBanRepository _banRepository;
        private readonly IGroupRepository _groupRepository;
        private readonly INotificationService _notificationService;

        public GroupBanJobService(
            IGroupBanRepository banRepository,
            IGroupRepository groupRepository,
            INotificationService notificationService)
        {
            _banRepository = banRepository;
            _groupRepository = groupRepository;
            _notificationService = notificationService;
        }

        public async Task NotifyExpiredBansAsync()
        {
            var now = DateTime.UtcNow;

            // Bans that ran their full course (not lifted early) and haven't been announced yet.
            var expired = await _banRepository.GetAllAsync(
                predicate: b => !b.LiftedEarly && !b.ExpiryNotified && b.BannedUntil <= now,
                enableTracking: true);

            if (!expired.Any())
                return;

            // Mark them notified first, so a slow/failed notification can't cause re-sends.
            foreach (var ban in expired)
            {
                ban.ExpiryNotified = true;
                _banRepository.Update(ban);
            }
            await _banRepository.SaveChangesAsync();

            var groupNames = new Dictionary<Guid, string>();
            foreach (var ban in expired)
            {
                if (!groupNames.TryGetValue(ban.GroupId, out var name))
                {
                    var group = await _groupRepository.GetByIdAsync(ban.GroupId);
                    name = group?.Name ?? "the group";
                    groupNames[ban.GroupId] = name;
                }

                await _notificationService.CreateAsync(new CreateNotificationDto(
                    ban.UserId, NotificationType.System,
                    $"Ban expired in {name}",
                    "Your ban has ended — you can view and post in the group again.",
                    $"/groups/{ban.GroupId}", ban.GroupId));
            }
        }
    }
}
