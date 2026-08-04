using System;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.Extensions.Caching.Distributed;
using Microsoft.Extensions.Logging;
using Movie.Application.Services.External.Interfaces;
using StackExchange.Redis;

namespace Movie.Infrustructure.Services
{
    /// <summary>
    /// Redis-backed <see cref="ICacheService"/>. Values are stored as JSON via
    /// <see cref="IDistributedCache"/>; the per-entity version counter is an atomic
    /// Redis INCR (<see cref="IConnectionMultiplexer"/>) so a write instantly invalidates
    /// every listing without deleting individual keys. Cache HIT/MISS is logged at
    /// Information level so caching is visible in the console during testing.
    /// </summary>
    public class RedisCacheService : ICacheService
    {
        private readonly IDistributedCache _cache;
        private readonly IConnectionMultiplexer _redis;
        private readonly ILogger<RedisCacheService> _logger;

        // Web defaults => camelCase, case-insensitive — matches how the API serialises DTOs.
        private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

        public RedisCacheService(
            IDistributedCache cache,
            IConnectionMultiplexer redis,
            ILogger<RedisCacheService> logger)
        {
            _cache = cache;
            _redis = redis;
            _logger = logger;
        }

        public async Task<T> GetOrSetAsync<T>(string entityType, string keySuffix, TimeSpan ttl, Func<Task<T>> factory)
        {
            string key;
            try
            {
                var version = await GetVersionAsync(entityType);
                key = $"{entityType}:list:v{version}:{keySuffix}";

                var cached = await _cache.GetStringAsync(key);
                if (cached is not null)
                {
                    _logger.LogInformation("Cache HIT  {Key}", key);
                    return JsonSerializer.Deserialize<T>(cached, JsonOptions)!;
                }

                _logger.LogInformation("Cache MISS {Key}", key);
            }
            catch (Exception ex)
            {
                // Never let a cache outage take down the endpoint — serve straight from the source.
                _logger.LogWarning(ex, "Cache read failed for {Entity}/{Suffix}; serving uncached.", entityType, keySuffix);
                return await factory();
            }

            var value = await factory();

            try
            {
                var serialized = JsonSerializer.Serialize(value, JsonOptions);
                await _cache.SetStringAsync(key, serialized, new DistributedCacheEntryOptions
                {
                    AbsoluteExpirationRelativeToNow = ttl
                });
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Cache write failed for {Key}.", key);
            }

            return value;
        }

        public async Task BumpVersionAsync(string entityType)
        {
            try
            {
                var db = _redis.GetDatabase();
                var newVersion = await db.StringIncrementAsync(VersionKey(entityType));
                _logger.LogInformation("Cache INVALIDATE {Entity} -> version {Version}", entityType, newVersion);
            }
            catch (Exception ex)
            {
                // A failed bump only means stale reads until the TTL expires — non-fatal for writes.
                _logger.LogWarning(ex, "Cache version bump failed for {Entity}.", entityType);
            }
        }

        private async Task<long> GetVersionAsync(string entityType)
        {
            var db = _redis.GetDatabase();
            var value = await db.StringGetAsync(VersionKey(entityType));
            return value.HasValue ? (long)value : 0L;
        }

        private static string VersionKey(string entityType) => $"{entityType}:cache:version";
    }
}
