using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Season
{
    public record CreateSeasonDto(
        int SeasonNumber,
        Guid SeriesId
    );
}
