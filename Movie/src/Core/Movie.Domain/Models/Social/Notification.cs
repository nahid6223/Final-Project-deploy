using Movie.Domain.Enums;
using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Social
{
    public class Notification : BaseEntity
    {
        public Guid UserId { get; set; }
        public AppUser User { get; set; } = null!;

        public NotificationType Type { get; set; }

        public string Title { get; set; } = null!;
        public string Message { get; set; } = null!;

        public string? ActionUrl { get; set; }

        // Type-a görə hansı entity-yə aid olduğu müəyyənləşir
        // (məs. Type=DuelResult -> DuelId, Type=GroupPost -> GroupPostId)
        public Guid? RelatedEntityId { get; set; }

        public bool IsRead { get; set; } = false;
        public DateTime? ReadAt { get; set; }
    }
}
