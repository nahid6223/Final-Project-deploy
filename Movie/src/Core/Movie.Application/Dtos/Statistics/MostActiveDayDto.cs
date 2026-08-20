using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Statistics
{
    /// <summary>
    /// The day of the week the user watches the most on, within the scope window. Count is the number
    /// of watch-history entries on that weekday; Percentage is its share of all entries in the window.
    /// Null when the user has no watch history in the window.
    /// </summary>
    public record MostActiveDayDto(
        string DayName,       // "Monday" … "Sunday"
        int Count,
        double Percentage     // 0–100
    );
}
