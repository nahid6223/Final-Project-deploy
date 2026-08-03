using System;

namespace Movie.Application.Common
{
    /// <summary>
    /// Formats a <see cref="TimeSpan"/> as a single, human-readable unit — the largest one
    /// that fits — e.g. "2 days", "3 hours", "12 minutes", "45 seconds". No combined units
    /// ("1 day 3 hours") and singular when the value is 1 ("1 hour", not "1 hours").
    /// </summary>
    public static class TimeSpanFormatter
    {
        public static string Humanize(TimeSpan span)
        {
            // Clamp negatives (e.g. an already-elapsed remaining time) to zero.
            if (span < TimeSpan.Zero) span = TimeSpan.Zero;

            if (span.TotalDays >= 1) return Unit((int)span.TotalDays, "day");
            if (span.TotalHours >= 1) return Unit((int)span.TotalHours, "hour");
            if (span.TotalMinutes >= 1) return Unit((int)span.TotalMinutes, "minute");
            return Unit((int)span.TotalSeconds, "second");
        }

        private static string Unit(int value, string noun) =>
            $"{value} {noun}{(value == 1 ? string.Empty : "s")}";
    }
}
