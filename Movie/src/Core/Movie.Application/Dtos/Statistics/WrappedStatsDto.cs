using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Statistics
{
    public class WrappedStatsDto
    {
        public string Scope { get; set; } = "year";        // "year" | "lifetime"
        public int? Year { get; set; }
        public int TotalFilmsWatched { get; set; }          // Σ WatchCount, Film
        public int TotalSeriesCompleted { get; set; }       // tam bitirilmiş serialların sayı (WatchCount-dan asılı olmayaraq)
        public int TotalEpisodesWatched { get; set; }       // Σ WatchCount, Episode
        public int TotalWatchTimeMinutes { get; set; }      // Σ(DurationMinutes * WatchCount), Film+Episode
        public List<GenreBreakdownItemDto> GenreBreakdown { get; set; } = new();
        public TopActorDto? TopActor { get; set; }
        public MostWatchedCountryDto? MostWatchedCountry { get; set; }
        public RatingStyleDto? RatingStyle { get; set; }
        public MostRewatchedDto? MostRewatched { get; set; }   // "On repeat" — most-replayed title
        public MostActiveDayDto? MostActiveDay { get; set; }   // weekday the user watches most on
        public int LongestStreak { get; set; }
        public int PointsEarnedInPeriod { get; set; }
    }
}
