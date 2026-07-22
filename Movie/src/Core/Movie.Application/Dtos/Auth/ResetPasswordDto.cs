using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Auth
{
    public record ResetPasswordDto(
        string Email,
        string Code,
        string NewPassword
    );
}
