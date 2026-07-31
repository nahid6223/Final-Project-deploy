using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Statistics
{
    /// <summary>
    /// The country that appears most often across the user's watched films/series
    /// (by each title's country) within the scope window.
    /// </summary>
    public record MostWatchedCountryDto(
        string CountryName,
        int Count
    );
}
