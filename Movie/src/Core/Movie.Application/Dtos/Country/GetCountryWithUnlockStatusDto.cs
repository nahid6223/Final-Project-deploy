using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Country
{
    public record GetCountryWithUnlockStatusDto(
        Guid Id,
        string Name,
        string Code,
        string? FlagUrl,
        double? Latitude,
        double? Longitude,
        bool IsUnlocked
    );
}
