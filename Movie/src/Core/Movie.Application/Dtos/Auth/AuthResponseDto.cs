using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Auth
{
    public record AuthResponseDto(
        Guid UserId,
        string Username,
        string Email,
        string AccessToken
    );
}
