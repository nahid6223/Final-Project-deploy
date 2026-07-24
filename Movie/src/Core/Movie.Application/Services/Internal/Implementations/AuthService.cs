using Microsoft.AspNetCore.Identity;
using Movie.Application.Dtos.Auth;
using Movie.Application.Services.External.Interfaces;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class AuthService : IAuthService
    {
        private readonly UserManager<AppUser> _userManager;
        private readonly ITokenService _tokenService;
        private readonly IEmailService _emailService;

        public AuthService(UserManager<AppUser> userManager, ITokenService tokenService, IEmailService emailService)
        {
            _userManager = userManager;
            _tokenService = tokenService;
            _emailService = emailService;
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

        public async Task<AuthResponseDto> LoginAsync(LoginDto dto)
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

            var roles = await _userManager.GetRolesAsync(user);
            var token = _tokenService.GenerateAccessToken(user, roles);

            return new AuthResponseDto(user.Id, user.UserName!, user.Email!, token);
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

            var anonymizedEmail = $"deleted_{Guid.NewGuid():N}@reel.deactivated";

            user.Email = anonymizedEmail;
            user.NormalizedEmail = anonymizedEmail.ToUpper();
            user.EmailConfirmed = false;
            user.IsDeleted = true;
            user.UpdatedAt = DateTime.UtcNow;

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
