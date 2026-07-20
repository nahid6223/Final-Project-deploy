using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Actor
{
    public record CastMemberDto(Guid ActorId, string ActorName, string? PhotoUrl, string CharacterName, int Order);
}
