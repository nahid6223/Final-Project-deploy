using FluentValidation;
using Movie.Application.Dtos.Auth;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Validators
{
    public class RegisterDtoValidator : AbstractValidator<RegisterDto>
    {
        public RegisterDtoValidator()
        {
            RuleFor(x => x.Username)
                .NotEmpty().WithMessage("Username tələb olunur.")
                .MinimumLength(3).WithMessage("Username ən azı 3 simvol olmalıdır.")
                .MaximumLength(50).WithMessage("Username 50 simvoldan çox olmamalıdır.");

            RuleFor(x => x.Email)
                .NotEmpty().WithMessage("Email tələb olunur.")
                .EmailAddress().WithMessage("Düzgün email formatı daxil edin.");

            RuleFor(x => x.Password)
                .NotEmpty().WithMessage("Şifrə tələb olunur.")
                .MinimumLength(8).WithMessage("Şifrə ən azı 8 simvol olmalıdır.")
                .Matches("[A-Z]").WithMessage("Şifrədə ən azı bir böyük hərf olmalıdır.")
                .Matches("[a-z]").WithMessage("Şifrədə ən azı bir kiçik hərf olmalıdır.")
                .Matches("[0-9]").WithMessage("Şifrədə ən azı bir rəqəm olmalıdır.");
        }
    }
}
