using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Statistics
{
    /// <summary>
    /// A fully-completed film or series (all episodes completed, for series),
    /// with the date it was completed. Filtered by the same scope/year window as
    /// GET /Users/me/stats. Carries IMDb rating and the user's own review rating
    /// (when present) so the completed grid can sort by them.
    /// </summary>
    public record CompletedItemDto(
        string ContentType, // "Film" | "Series"
        Guid ContentId,
        string Title,
        string? PosterUrl,
        DateTime CompletedAt,
        double? ImdbRating,
        int? UserRating
    );
}
