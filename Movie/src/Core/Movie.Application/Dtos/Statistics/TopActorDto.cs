using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Statistics
{
    public record TopActorDto(
        Guid ActorId,
        string FullName,
        string? PhotoUrl,
        int AppearanceCount
    );
}
