using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Actor
{
    public record GetActorDto(Guid Id, string FullName, string? PhotoUrl, string? Bio);
}
