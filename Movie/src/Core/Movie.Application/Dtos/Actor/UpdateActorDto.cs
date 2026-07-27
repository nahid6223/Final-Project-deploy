using Movie.Domain.Enums;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Actor
{
    public record UpdateActorDto(
        string? FullName,
        string? PhotoUrl,
        string? Bio,
        DateTime? DateOfBirth,
        DateTime? DateOfDeath,
        string? CountryName,
        Gender? Gender,
        bool? HasWonOscar
    );
}
