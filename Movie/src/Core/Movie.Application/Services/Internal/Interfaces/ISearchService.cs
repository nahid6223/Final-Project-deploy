using Movie.Application.Dtos.Search;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface ISearchService
    {
        Task<SearchResultDto> SearchAsync(string query);
    }
}
