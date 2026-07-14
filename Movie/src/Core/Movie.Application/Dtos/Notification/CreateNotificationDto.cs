using Movie.Domain.Enums;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Notification
{
    public record CreateNotificationDto(
    Guid UserId,
    NotificationType Type,
    string Title,
    string Message,
    string? ActionUrl,
    Guid? RelatedEntityId
);
}
