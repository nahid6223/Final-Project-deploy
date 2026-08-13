using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.User
{
    public record GetProfileDto(
        Guid Id,
        string Username,
        string Email,
        string? ProfilePictureUrl,
        string? Bio,
        int Points,
        int Tokens,
        int CurrentStreak,
        int LongestStreak,
        bool IsPrivate,
        string? EquippedFrameName,
        string? EquippedTextColorName,
        string? EquippedEmoji,
        string? EquippedAccessoryName
    );
}
