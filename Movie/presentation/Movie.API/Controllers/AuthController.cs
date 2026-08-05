using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Hosting;
using Movie.Application.Dtos.Auth;
using Movie.Application.Services.Internal.Interfaces;
using System.Security.Claims;

namespace Movie.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly IAuthService _authService;
        private readonly IWebHostEnvironment _env;

        public AuthController(IAuthService authService, IWebHostEnvironment env)
        {
            _authService = authService;
            _env = env;
        }

        [HttpPost("register")]
        public async Task<IActionResult> Register([FromBody] RegisterDto dto)
        {
            var result = await _authService.RegisterAsync(dto);
            return Ok(new { message = "Qeydiyyat uğurludur. Email ünvanınıza göndərilən kodu daxil edərək hesabınızı təsdiqləyin.", user = result });
        }

        [HttpPost("confirm-email")]
        public async Task<IActionResult> ConfirmEmail([FromBody] ConfirmEmailDto dto)
        {
            var message = await _authService.ConfirmEmailAsync(dto);
            return Ok(new { message });
        }

        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginDto dto)
        {
            var result = await _authService.LoginAsync(dto, GetIp());
            SetRefreshCookie(result.RefreshToken, result.RefreshTokenExpiresAt);
            return Ok(result.Response);
        }

        // No [Authorize]: the HttpOnly refresh cookie IS the credential here (the access
        // token is expired by the time the client calls this).
        [HttpPost("refresh")]
        public async Task<IActionResult> Refresh()
        {
            var token = Request.Cookies[RefreshCookieName];
            try
            {
                var result = await _authService.RefreshAsync(token ?? string.Empty, GetIp());
                SetRefreshCookie(result.RefreshToken, result.RefreshTokenExpiresAt);
                return Ok(result.Response);
            }
            catch (UnauthorizedAccessException ex)
            {
                // Invalid / expired / reused / revoked → the client is fully logged out.
                ClearRefreshCookie();
                return Unauthorized(new { status = 401, message = ex.Message });
            }
        }

        [HttpPost("logout")]
        public async Task<IActionResult> Logout()
        {
            var token = Request.Cookies[RefreshCookieName];
            await _authService.LogoutAsync(token);
            ClearRefreshCookie();
            return Ok(new { message = "Çıxış edildi." });
        }

        private Guid GetUserId() =>
            Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        // ---- Refresh-token cookie helpers ----
        // The frontend reaches the API same-origin through the Vite dev proxy (and, in prod,
        // a same-origin reverse proxy), so the refresh cookie is first-party: SameSite=Lax is
        // sufficient in both environments. Secure is environment-aware: false in Development so
        // the cookie is stored over the plain-HTTP dev origin (browsers drop Secure cookies over
        // http), true in Production (HTTPS). Path is scoped to the auth endpoints only.
        private const string RefreshCookieName = "refreshToken";

        private CookieOptions BuildRefreshCookieOptions() => new()
        {
            HttpOnly = true,
            Secure = !_env.IsDevelopment(),
            SameSite = SameSiteMode.Lax,
            Path = "/api/Auth",
            IsEssential = true
        };

        private void SetRefreshCookie(string token, DateTime expiresAt)
        {
            var options = BuildRefreshCookieOptions();
            options.Expires = expiresAt;
            Response.Cookies.Append(RefreshCookieName, token, options);
        }

        private void ClearRefreshCookie()
        {
            // Delete must repeat the same attributes (Path/Secure/SameSite) or the browser won't match it.
            Response.Cookies.Delete(RefreshCookieName, BuildRefreshCookieOptions());
        }

        private string? GetIp() => HttpContext.Connection.RemoteIpAddress?.ToString();

        [Authorize]
        [HttpPut("change-password")]
        public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
        {
            var message = await _authService.ChangePasswordAsync(GetUserId(), dto);
            return Ok(new { message });
        }

        [HttpPost("forgot-password")]
        public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordDto dto)
        {
            var message = await _authService.ForgotPasswordAsync(dto);
            return Ok(new { message });
        }

        [HttpPost("reset-password")]
        public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordDto dto)
        {
            var message = await _authService.ResetPasswordAsync(dto);
            return Ok(new { message });
        }

        [Authorize]
        [HttpPut("change-email/request")]
        public async Task<IActionResult> RequestEmailChange([FromBody] ChangeEmailRequestDto dto)
        {
            var message = await _authService.RequestEmailChangeAsync(GetUserId(), dto);
            return Ok(new { message });
        }

        [Authorize]
        [HttpPut("change-email/confirm")]
        public async Task<IActionResult> ConfirmEmailChange([FromBody] ChangeEmailConfirmDto dto)
        {
            var message = await _authService.ConfirmEmailChangeAsync(GetUserId(), dto);
            return Ok(new { message });
        }

        [Authorize]
        [HttpPost("deactivate")]
        public async Task<IActionResult> DeactivateAccount([FromBody] DeactivateAccountDto dto)
        {
            var message = await _authService.DeactivateAccountAsync(GetUserId(), dto);
            return Ok(new { message });
        }
    }
}
