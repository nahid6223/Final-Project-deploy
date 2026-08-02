using Movie.Application.Dtos.Notification;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface INotificationService
    {
        Task<List<GetNotificationDto>> GetByUserAsync(Guid userId);
        Task<int> GetUnreadCountAsync(Guid userId);
        Task MarkAsReadAsync(Guid notificationId, Guid userId);
        Task MarkAllAsReadAsync(Guid userId);
        Task CreateAsync(CreateNotificationDto dto);

        /// <summary>Fan-out: persist many notifications in one round-trip, then push each.</summary>
        Task CreateManyAsync(IEnumerable<CreateNotificationDto> dtos);
    }
}
