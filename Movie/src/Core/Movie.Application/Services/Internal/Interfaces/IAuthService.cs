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
        Task<AuthResultDto> LoginAsync(LoginDto dto, string? ipAddress);
        Task<AuthResultDto> RefreshAsync(string refreshToken, string? ipAddress);
        Task LogoutAsync(string? refreshToken);
        Task<string> ChangePasswordAsync(Guid userId, ChangePasswordDto dto);
        Task<string> ForgotPasswordAsync(ForgotPasswordDto dto);
        Task<string> ResetPasswordAsync(ResetPasswordDto dto);

        Task<string> RequestEmailChangeAsync(Guid userId, ChangeEmailRequestDto dto);
        Task<string> ConfirmEmailChangeAsync(Guid userId, ChangeEmailConfirmDto dto);
        Task<string> DeactivateAccountAsync(Guid userId, DeactivateAccountDto dto);

    }
}
