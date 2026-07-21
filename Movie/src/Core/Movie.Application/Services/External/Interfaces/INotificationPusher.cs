using Movie.Application.Dtos.Notification;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.External.Interfaces
{
    public interface INotificationPusher
    {
        Task PushToUserAsync(Guid userId, GetNotificationDto notification);
    }
}
