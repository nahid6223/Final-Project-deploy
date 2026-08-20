using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Statistics
{
    /// <summary>
    /// The single title the user has replayed the most within the scope window ("On repeat").
    /// WatchCount is the film's own WatchCount, or — for a series — the highest WatchCount among
    /// its watched episodes (a proxy for "the show you keep coming back to"). Null when nothing
    /// was watched more than once.
    /// </summary>
    public record MostRewatchedDto(
        string ContentType,   // "Film" | "Series"
        Guid ContentId,
        string Title,
        string? PosterUrl,
        int WatchCount        // times watched (≥ 2)
    );
}
