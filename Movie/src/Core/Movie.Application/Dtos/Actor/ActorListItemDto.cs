using Movie.Domain.Enums;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Actor
{
    public record ActorListItemDto(
        Guid Id,
        string FullName,
        string? PhotoUrl,
        bool HasWonOscar,
        DateTime? DateOfBirth,
        DateTime? DateOfDeath,
        string? CountryName,
        Gender? Gender);
}
