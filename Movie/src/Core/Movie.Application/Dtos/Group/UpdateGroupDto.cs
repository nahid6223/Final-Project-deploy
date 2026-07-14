using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Group
{
    public record UpdateGroupDto(
     string? Name,
     string? Description,
     string? IconUrl
 );
}
