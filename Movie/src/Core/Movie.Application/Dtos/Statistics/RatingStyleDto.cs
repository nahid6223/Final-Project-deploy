using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Statistics
{
    /// <summary>
    /// The user's own average review rating over the scope window. Null when the
    /// user has no ratings in the window.
    /// </summary>
    public record RatingStyleDto(
        double? UserAverageRating
    );
}
