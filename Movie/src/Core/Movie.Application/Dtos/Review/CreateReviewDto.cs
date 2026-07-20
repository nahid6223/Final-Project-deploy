using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Review
{
    public record CreateReviewDto(Guid? FilmId, Guid? SeriesId, int? Rating, string? Comment);
}
