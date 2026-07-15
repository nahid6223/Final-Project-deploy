using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Search
{
    public record GetGroupSearchDto(
    Guid Id,
    string Name,
    string? IconUrl,
    int MemberCount
);
}
