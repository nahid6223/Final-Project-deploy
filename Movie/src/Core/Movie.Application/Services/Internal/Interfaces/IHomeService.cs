using Movie.Application.Dtos.Home;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IHomeService
    {
        /// <summary>
        /// Upcoming Films + Series (ReleaseDate &gt; now, UTC), merged and ordered by
        /// release date ascending, capped at <paramref name="take"/> combined results.
        /// </summary>
        Task<List<UpcomingContentDto>> GetUpcomingAsync(int take = 10);
    }
}
