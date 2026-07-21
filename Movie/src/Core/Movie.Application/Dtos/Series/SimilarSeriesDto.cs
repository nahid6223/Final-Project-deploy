using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Series
{
    public record SimilarSeriesDto(
       Guid Id,
       string Title,
       string? PosterUrl,
       double? ImdbRating,
       double ReelRating
   );
}
