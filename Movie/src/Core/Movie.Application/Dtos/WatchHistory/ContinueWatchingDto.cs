using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.WatchHistory
{
    public record ContinueWatchingDto(
        Guid ContentId,        // Film üçün FilmId, Serial üçün SeriesId (naviqasiya üçün)
        string MediaType,      // "Film" və ya "Series"
        string Title,
        string? PosterUrl,
        Guid? EpisodeId,       // Yalnız Series-də dolu olur (davam ediləcək epizod)
        int? SeasonNumber,
        int? EpisodeNumber,
        string? EpisodeTitle,  // Yalnız Series-də dolu olur (davam ediləcək epizodun adı)
        int ProgressMinutes,
        int DurationMinutes,
        double ProgressPercentage,
        int PositionSeconds,   // saxlanmış oxutma mövqeyi (davam etdirmək üçün)
        DateTime WatchedAt
    );
}
