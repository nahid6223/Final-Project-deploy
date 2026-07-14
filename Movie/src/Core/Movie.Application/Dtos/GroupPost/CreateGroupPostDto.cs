using Movie.Domain.Enums;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.GroupPost
{
    public record CreateGroupPostDto(
    string? Content,
    string? MediaUrl,
    MediaType? MediaType
);
}
