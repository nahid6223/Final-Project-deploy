using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Episode
{
    public record GetEpisodeDto(
        Guid Id,
        int EpisodeNumber,
        string Title,
        int DurationMinutes,
        string? VideoUrl,
        Guid SeasonId
    );
}
