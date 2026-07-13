using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.WatchHistory
{
    public record GenreStatDto(
        string CategoryName,
        int Count
    );
}
