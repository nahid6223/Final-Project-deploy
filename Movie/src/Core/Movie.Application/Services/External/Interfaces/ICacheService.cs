using System;
using System.Threading.Tasks;

namespace Movie.Application.Services.External.Interfaces
{
    /// <summary>
    /// Distributed (Redis-backed) cache for read-heavy listings, with versioned invalidation.
    ///
    /// A per-entity-type version counter is folded into every cache key. Bumping that counter
    /// (<see cref="BumpVersionAsync"/>) instantly orphans every cached listing for the entity —
    /// no key enumeration or pattern-delete required. The orphaned entries are never read again
    /// (their keys carry the old version) and fall out of Redis on their own TTL.
    /// </summary>
    public interface ICacheService
    {
        /// <summary>
        /// Returns the cached value for (<paramref name="entityType"/>, <paramref name="keySuffix"/>),
        /// or invokes <paramref name="factory"/>, caches its result as JSON for <paramref name="ttl"/>,
        /// and returns it. Falls back to <paramref name="factory"/> (uncached) if Redis is unreachable.
        /// </summary>
        Task<T> GetOrSetAsync<T>(string entityType, string keySuffix, TimeSpan ttl, Func<Task<T>> factory);

        /// <summary>
        /// Bumps the version counter for <paramref name="entityType"/>, invalidating all of its
        /// cached listings at once. Call this from create/update/delete write paths.
        /// </summary>
        Task BumpVersionAsync(string entityType);
    }
}
