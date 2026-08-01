using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.User
{
    public record UpdateProfileDto(
        string? ProfilePictureUrl,
        string? Bio,
        bool? IsPrivate
    );
}
