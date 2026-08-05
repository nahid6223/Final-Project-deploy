using System;
using Movie.Domain.Models.Common;

namespace Movie.Domain.Models.Identity
{
    /// <summary>
    /// A rotating refresh token. Only a hash of the raw token is ever stored (the raw value
    /// lives only in the client's HttpOnly cookie), the same way passwords are never stored raw.
    /// Rotation + reuse-detection audit trail is captured via <see cref="RevokedAt"/> and
    /// <see cref="ReplacedByTokenHash"/>.
    /// </summary>
    public class RefreshToken : BaseEntity
    {
        public Guid UserId { get; set; }
        public AppUser User { get; set; } = null!;

        /// <summary>SHA-256 hash (base64) of the raw refresh token.</summary>
        public string TokenHash { get; set; } = string.Empty;

        public DateTime ExpiresAt { get; set; }

        /// <summary>Set when the token is rotated, revoked, or replaced. Null while active.</summary>
        public DateTime? RevokedAt { get; set; }

        /// <summary>Hash of the token that superseded this one on rotation (audit trail).</summary>
        public string? ReplacedByTokenHash { get; set; }

        /// <summary>IP that created the token, when available (audit only).</summary>
        public string? CreatedByIp { get; set; }

        public bool IsActive => RevokedAt == null && DateTime.UtcNow < ExpiresAt;
    }
}
