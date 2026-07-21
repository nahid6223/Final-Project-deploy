using Microsoft.AspNetCore.SignalR;
using Movie.Application.Dtos.Notification;
using Movie.Application.Services.External.Interfaces;
using Movie.Infrustructure.Realtime;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Infrustructure.Services
{
    public class NotificationPusher : INotificationPusher
    {
        private readonly IHubContext<NotificationHub> _hubContext;

        public NotificationPusher(IHubContext<NotificationHub> hubContext)
        {
            _hubContext = hubContext;
        }

        public async Task PushToUserAsync(Guid userId, GetNotificationDto notification)
        {
            await _hubContext.Clients
                .Group(userId.ToString())
                .SendAsync("ReceiveNotification", notification);
        }
    }
}
