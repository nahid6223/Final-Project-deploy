using System;

namespace Movie.Application.Dtos.User
{
    /// <summary>
    /// Partial profile update (PUT /Users/me). Convention: a null field means "leave unchanged"
    /// (Settings reuses this DTO for just the privacy toggle).
    /// Frame equip is gated by <see cref="UpdateFrame"/> so null can't be confused with "no change":
    /// when true, the equipped frame is set to <see cref="EquippedFrameInventoryId"/> (null = unequip).
    /// </summary>
    public record UpdateProfileDto(
        string? ProfilePictureUrl,
        string? Bio,
        bool? IsPrivate,
        string? Username,
        bool? UpdateFrame,
        Guid? EquippedFrameInventoryId
    );
}
