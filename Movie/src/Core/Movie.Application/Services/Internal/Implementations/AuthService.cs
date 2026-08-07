using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Movie.Application.Common;
using Movie.Application.Dtos.Auth;
using Movie.Application.Services.External.Interfaces;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Application.Settings;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class AuthService : IAuthService
    {
        private readonly UserManager<AppUser> _userManager;
        private readonly ITokenService _tokenService;
        private readonly IEmailService _emailService;
        private readonly IRefreshTokenRepository _refreshTokens;
        private readonly ILogger<AuthService> _logger;
        private readonly JwtSettings _jwtSettings;
        private readonly IQuestService _questService;

        public AuthService(
            UserManager<AppUser> userManager,
            ITokenService tokenService,
            IEmailService emailService,
            IRefreshTokenRepository refreshTokens,
            ILogger<AuthService> logger,
            IOptions<JwtSettings> jwtSettings,
            IQuestService questService)
        {
            _userManager = userManager;
            _tokenService = tokenService;
            _emailService = emailService;
            _refreshTokens = refreshTokens;
            _logger = logger;
            _jwtSettings = jwtSettings.Value;
            _questService = questService;
        }

        public async Task<string> RegisterAsync(RegisterDto dto)
        {
            var existingUser = await _userManager.FindByEmailAsync(dto.Email);
            if (existingUser != null)
                throw new InvalidOperationException("Bu email artıq istifadə olunub.");

            var user = new AppUser
            {
                UserName = dto.Username,
                Email = dto.Email,
                CreatedAt = DateTime.UtcNow
            };

            var result = await _userManager.CreateAsync(user, dto.Password);
            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                throw new InvalidOperationException(errors);
            }

            await _userManager.AddToRoleAsync(user, "User");

            var code = new Random().Next(100000, 999999).ToString();
            user.EmailVerificationCode = code;
            user.EmailVerificationCodeExpiry = DateTime.UtcNow.AddMinutes(10);
            await _userManager.UpdateAsync(user);

            await _emailService.SendEmailAsync(
                user.Email!,
                "REEL - Email Təsdiqi",
                $"<h2>Salam, {user.UserName}!</h2><p>Qeydiyyatı tamamlamaq üçün kodunuz: <strong>{code}</strong></p><p>Kod 10 dəqiqə ərzində keçərlidir.</p>");

            return "Qeydiyyat uğurludur. Email ünvanınıza göndərilən kodu daxil edərək hesabınızı təsdiqləyin.";
        }

        public async Task<string> ConfirmEmailAsync(ConfirmEmailDto dto)
        {
            var user = await _userManager.FindByEmailAsync(dto.Email);
            if (user == null)
                throw new KeyNotFoundException("İstifadəçi tapılmadı.");

            if (user.EmailConfirmed)
                throw new InvalidOperationException("Email artıq təsdiqlənib.");

            if (user.EmailVerificationCode != dto.Code)
                throw new InvalidOperationException("Kod yanlışdır.");

            if (user.EmailVerificationCodeExpiry == null || user.EmailVerificationCodeExpiry < DateTime.UtcNow)
                throw new InvalidOperationException("Kodun vaxtı bitib. Yenidən qeydiyyatdan keçin.");

            user.EmailConfirmed = true;
            user.EmailVerificationCode = null;
            user.EmailVerificationCodeExpiry = null;
            await _userManager.UpdateAsync(user);

            return "Email uğurla təsdiqləndi. İndi giriş edə bilərsiniz.";
        }

        public async Task<AuthResultDto> LoginAsync(LoginDto dto, string? ipAddress)
        {
            var user = await _userManager.FindByEmailAsync(dto.UsernameOrEmail)
                       ?? await _userManager.FindByNameAsync(dto.UsernameOrEmail);

            if (user == null)
                throw new UnauthorizedAccessException("İstifadəçi tapılmadı.");

            if (user.IsDeleted)
                throw new UnauthorizedAccessException("Bu hesab deaktiv edilib.");

            var isPasswordValid = await _userManager.CheckPasswordAsync(user, dto.Password);
            if (!isPasswordValid)
                throw new UnauthorizedAccessException("Şifrə yanlışdır.");

            if (!user.EmailConfirmed)
                throw new UnauthorizedAccessException("Zəhmət olmasa əvvəlcə email ünvanınızı təsdiqləyin.");

            // First-login one-time quest (credited once; existing users are baselined uncredited at ship).
            await _questService.EvaluateAsync(user.Id, Movie.Domain.Enums.QuestTriggerType.FirstLogin);

            // Record the login time for admin "logins today" metrics (there is no separate login-event log).
            user.LastLoginAt = DateTime.UtcNow;
            await _userManager.UpdateAsync(user);

            return await IssueTokensAsync(user, ipAddress);
        }

        public async Task<AuthResultDto> RefreshAsync(string refreshToken, string? ipAddress)
        {
            if (string.IsNullOrEmpty(refreshToken))
                throw new UnauthorizedAccessException("Refresh token tapılmadı.");

            var hash = HashToken(refreshToken);
            var existing = await _refreshTokens.GetAsync(t => t.TokenHash == hash, enableTracking: true);

            if (existing == null)
                throw new UnauthorizedAccessException("Refresh token etibarsızdır.");

            // Reuse detection: a token that was already rotated/revoked is being presented again.
            // Treat as a theft signal and revoke every active token this user owns.
            if (existing.RevokedAt != null)
            {
                _logger.LogWarning(
                    "SECURITY: Refresh token reuse detected for user {UserId} (token {TokenId}). Revoking all active refresh tokens for this user.",
                    existing.UserId, existing.Id);

                var active = await _refreshTokens.GetAllAsync(
                    t => t.UserId == existing.UserId && t.RevokedAt == null,
                    enableTracking: true);

                foreach (var t in active)
                    t.RevokedAt = DateTime.UtcNow;

                if (active.Count > 0)
                {
                    _refreshTokens.UpdateRange(active);
                    await _refreshTokens.SaveChangesAsync();
                }

                throw new UnauthorizedAccessException("Refresh token təkrar istifadə aşkarlandı. Bütün sessiyalar ləğv edildi.");
            }

            if (existing.ExpiresAt <= DateTime.UtcNow)
                throw new UnauthorizedAccessException("Refresh tokenin vaxtı bitib.");

            var user = await _userManager.FindByIdAsync(existing.UserId.ToString());
            if (user == null || user.IsDeleted)
                throw new UnauthorizedAccessException("İstifadəçi tapılmadı.");

            // Rotate: issue a fresh token, then revoke the presented one and link them for the audit trail.
            var result = await IssueTokensAsync(user, ipAddress);
            existing.RevokedAt = DateTime.UtcNow;
            existing.ReplacedByTokenHash = HashToken(result.RefreshToken);
            _refreshTokens.Update(existing);
            await _refreshTokens.SaveChangesAsync();

            return result;
        }

        public async Task LogoutAsync(string? refreshToken)
        {
            if (string.IsNullOrEmpty(refreshToken))
                return;

            var hash = HashToken(refreshToken);
            var existing = await _refreshTokens.GetAsync(t => t.TokenHash == hash, enableTracking: true);

            if (existing != null && existing.RevokedAt == null)
            {
                existing.RevokedAt = DateTime.UtcNow;
                _refreshTokens.Update(existing);
                await _refreshTokens.SaveChangesAsync();
            }
        }

        /// <summary>Generate an access token + a fresh persisted (hashed) refresh token for the user.</summary>
        private async Task<AuthResultDto> IssueTokensAsync(AppUser user, string? ipAddress)
        {
            var roles = await _userManager.GetRolesAsync(user);
            var accessToken = _tokenService.GenerateAccessToken(user, roles);

            var rawRefresh = GenerateRawRefreshToken();
            var row = new RefreshToken
            {
                Id = Guid.NewGuid(),
                UserId = user.Id,
                TokenHash = HashToken(rawRefresh),
                ExpiresAt = DateTime.UtcNow.AddDays(_jwtSettings.RefreshTokenExpiresInDays),
                CreatedByIp = ipAddress
                // CreatedAt is stamped by AppDbContext.SaveChangesAsync (BaseEntity).
            };

            await _refreshTokens.AddAsync(row);
            await _refreshTokens.SaveChangesAsync();

            var response = new AuthResponseDto(user.Id, user.UserName!, user.Email!, accessToken);
            return new AuthResultDto(response, rawRefresh, row.ExpiresAt);
        }

        /// <summary>64 cryptographically-random bytes, base64url-encoded (cookie-safe: no +, /, =).</summary>
        private static string GenerateRawRefreshToken()
        {
            var bytes = RandomNumberGenerator.GetBytes(64);
            return Convert.ToBase64String(bytes)
                .Replace('+', '-')
                .Replace('/', '_')
                .TrimEnd('=');
        }

        /// <summary>SHA-256 hash (base64) of the raw token — only the hash is ever persisted.</summary>
        private static string HashToken(string rawToken)
        {
            var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(rawToken));
            return Convert.ToBase64String(bytes);
        }
        public async Task<string> ChangePasswordAsync(Guid userId, ChangePasswordDto dto)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null)
                throw new KeyNotFoundException("İstifadəçi tapılmadı.");

            var result = await _userManager.ChangePasswordAsync(user, dto.CurrentPassword, dto.NewPassword);
            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                throw new InvalidOperationException(errors);
            }

            return "Şifrəniz uğurla dəyişdirildi.";
        }

        public async Task<string> ForgotPasswordAsync(ForgotPasswordDto dto)
        {
            var user = await _userManager.FindByEmailAsync(dto.Email);
            if (user == null)
                throw new KeyNotFoundException("Bu email ilə istifadəçi tapılmadı.");

            var code = new Random().Next(100000, 999999).ToString();
            user.PasswordResetCode = code;
            user.PasswordResetCodeExpiry = DateTime.UtcNow.AddMinutes(10);
            await _userManager.UpdateAsync(user);

            await _emailService.SendEmailAsync(
                user.Email!,
                "REEL - Şifrə Sıfırlama",
                $"<h2>Salam, {user.UserName}!</h2><p>Şifrənizi sıfırlamaq üçün kodunuz: <strong>{code}</strong></p><p>Kod 10 dəqiqə ərzində keçərlidir.</p>");

            return "Şifrə sıfırlama kodu email ünvanınıza göndərildi.";
        }

        public async Task<string> ResetPasswordAsync(ResetPasswordDto dto)
        {
            var user = await _userManager.FindByEmailAsync(dto.Email);
            if (user == null)
                throw new KeyNotFoundException("İstifadəçi tapılmadı.");

            if (user.PasswordResetCode != dto.Code)
                throw new InvalidOperationException("Kod yanlışdır.");

            if (user.PasswordResetCodeExpiry == null || user.PasswordResetCodeExpiry < DateTime.UtcNow)
                throw new InvalidOperationException("Kodun vaxtı bitib. Yenidən sıfırlama tələb edin.");

            var resetToken = await _userManager.GeneratePasswordResetTokenAsync(user);
            var result = await _userManager.ResetPasswordAsync(user, resetToken, dto.NewPassword);

            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                throw new InvalidOperationException(errors);
            }

            user.PasswordResetCode = null;
            user.PasswordResetCodeExpiry = null;
            await _userManager.UpdateAsync(user);

            return "Şifrəniz uğurla sıfırlandı. İndi yeni şifrə ilə giriş edə bilərsiniz.";
        }

        public async Task<string> RequestEmailChangeAsync(Guid userId, ChangeEmailRequestDto dto)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null)
                throw new KeyNotFoundException("İstifadəçi tapılmadı.");

            var existingUser = await _userManager.FindByEmailAsync(dto.NewEmail);
            if (existingUser != null)
                throw new InvalidOperationException("Bu email artıq başqa bir hesabda istifadə olunub.");

            var code = new Random().Next(100000, 999999).ToString();
            user.PendingEmail = dto.NewEmail;
            user.EmailChangeCode = code;
            user.EmailChangeCodeExpiry = DateTime.UtcNow.AddMinutes(10);
            await _userManager.UpdateAsync(user);

            await _emailService.SendEmailAsync(
                dto.NewEmail,
                "REEL - Email Dəyişikliyi Təsdiqi",
                $"<h2>Salam, {user.UserName}!</h2><p>Yeni email ünvanınızı təsdiqləmək üçün kodunuz: <strong>{code}</strong></p><p>Kod 10 dəqiqə ərzində keçərlidir.</p>");

            return "Təsdiq kodu yeni email ünvanınıza göndərildi.";
        }

        public async Task<string> ConfirmEmailChangeAsync(Guid userId, ChangeEmailConfirmDto dto)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null)
                throw new KeyNotFoundException("İstifadəçi tapılmadı.");

            if (string.IsNullOrEmpty(user.PendingEmail))
                throw new InvalidOperationException("Gözləyən email dəyişikliyi yoxdur.");

            if (user.EmailChangeCode != dto.Code)
                throw new InvalidOperationException("Kod yanlışdır.");

            if (user.EmailChangeCodeExpiry == null || user.EmailChangeCodeExpiry < DateTime.UtcNow)
                throw new InvalidOperationException("Kodun vaxtı bitib. Yenidən cəhd edin.");

            user.Email = user.PendingEmail;
            user.NormalizedEmail = user.PendingEmail.ToUpper();
            user.PendingEmail = null;
            user.EmailChangeCode = null;
            user.EmailChangeCodeExpiry = null;

            var result = await _userManager.UpdateAsync(user);
            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                throw new InvalidOperationException(errors);
            }

            return "Email ünvanınız uğurla dəyişdirildi.";
        }

        public async Task<string> DeactivateAccountAsync(Guid userId, DeactivateAccountDto dto)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            if (user == null)
                throw new KeyNotFoundException("İstifadəçi tapılmadı.");

            var isPasswordValid = await _userManager.CheckPasswordAsync(user, dto.CurrentPassword);
            if (!isPasswordValid)
                throw new UnauthorizedAccessException("Şifrə yanlışdır.");

            UserDeactivation.Apply(user);

            var result = await _userManager.UpdateAsync(user);
            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                throw new InvalidOperationException(errors);
            }

            return "Hesabınız uğurla deaktiv edildi.";
        }
    }
}
