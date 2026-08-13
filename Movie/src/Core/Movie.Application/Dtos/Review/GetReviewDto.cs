using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Review
{
    public record GetReviewDto(
        Guid Id,
        Guid UserId,
        string Username,
        string? ProfilePictureUrl,
        Guid? FilmId,
        string? FilmTitle,
        Guid? SeriesId,
        string? SeriesTitle,
        string? PosterUrl,
        int? Rating,
        string? Comment,
        DateTime CreatedAt,
        string? EquippedTextColorName
    );
}
