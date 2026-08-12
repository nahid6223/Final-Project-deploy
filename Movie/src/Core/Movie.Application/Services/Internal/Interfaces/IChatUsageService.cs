using System;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    /// <summary>Outcome of a daily AI-chat quota check + consume.</summary>
    public record ChatQuotaResult(bool Allowed, bool Unlimited, int Limit, int Used, int Remaining);

    /// <summary>
    /// Per-user daily rate limiting for the AI assistant. Standard/Pro have a daily message cap;
    /// Pro Plus is unlimited. The tier is read server-side from the user record — never the client.
    /// </summary>
    public interface IChatUsageService
    {
        /// <summary>
        /// Atomically checks today's usage against the caller's tier limit and, if allowed, records
        /// one message. Returns whether the message may proceed plus the remaining allowance.
        /// </summary>
        Task<ChatQuotaResult> TryConsumeAsync(Guid userId);
    }
}
