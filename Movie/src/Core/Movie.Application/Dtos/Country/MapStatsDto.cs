using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Country
{
    public record MapStatsDto(
        int TotalCountries,
        int UnlockedCountries,
        string? MostWatchedCountryName
    );
}
