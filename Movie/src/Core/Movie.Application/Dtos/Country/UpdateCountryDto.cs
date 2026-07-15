using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Country
{
    public record UpdateCountryDto(
        string? Name,
        string? Code,
        string? FlagUrl,
        double? Latitude,
        double? Longitude
    );
}
