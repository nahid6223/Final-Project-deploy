using Movie.Application.Dtos.Auth;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IAuthService
    {
        Task<string> RegisterAsync(RegisterDto dto);
        Task<string> ConfirmEmailAsync(ConfirmEmailDto dto);
        Task<AuthResponseDto> LoginAsync(LoginDto dto);
    }
}
