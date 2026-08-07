using Amazon;
using Amazon.Runtime;
using Amazon.S3;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Movie.Application.Services.External.Interfaces;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Application.Settings;
using Movie.Infrustructure.Services;
using Movie.Infrustructure.Realtime;
using StackExchange.Redis;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Infrustructure
{
    public static class DependencyInjection
    {
        public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
        {
            services.Configure<JwtSettings>(configuration.GetSection("JwtSettings"));
            services.Configure<StripeSettings>(configuration.GetSection("Stripe"));
            services.Configure<GeminiSettings>(configuration.GetSection("Gemini"));
            services.Configure<AwsSettings>(configuration.GetSection("AWS"));

            // --- AWS S3 file storage (user uploads: avatars, group/channel media) --------
            // Credentials + region come from config (User Secrets in dev). The client is
            // thread-safe, so it's a singleton per AWS SDK guidance.
            services.AddSingleton<IAmazonS3>(sp =>
            {
                var aws = sp.GetRequiredService<IOptions<AwsSettings>>().Value;
                var credentials = new BasicAWSCredentials(aws.AccessKeyId, aws.SecretAccessKey);
                return new AmazonS3Client(credentials, RegionEndpoint.GetBySystemName(aws.Region));
            });
            services.AddScoped<IFileStorageService, S3FileStorageService>();

            // Typed HttpClient for the Gemini-backed AI assistant.
            services.AddHttpClient<IChatService, GeminiChatService>();

            services.AddScoped<ITokenService, TokenService>();
            services.AddScoped<IEmailService, EmailService>();
            services.AddScoped<INotificationPusher, NotificationPusher>();

            // --- Redis caching ---------------------------------------------------------
            // Connection string falls back to a local default so a dev machine works out of the box.
            var redisConnection = configuration.GetConnectionString("Redis") ?? "localhost:6379";

            // Shared, thread-safe multiplexer (singleton, per StackExchange.Redis guidance).
            // Used directly for the atomic INCR that drives versioned cache invalidation.
            services.AddSingleton<IConnectionMultiplexer>(
                _ => ConnectionMultiplexer.Connect(redisConnection));

            // ASP.NET Core's IDistributedCache, backed by the same Redis instance.
            services.AddStackExchangeRedisCache(options => options.Configuration = redisConnection);

            services.AddScoped<ICacheService, RedisCacheService>();

            services.AddSignalR();

            services.AddAuthentication(options =>
            {
                options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
            })
            .AddJwtBearer(options =>
            {
                var jwtSettings = configuration.GetSection("JwtSettings").Get<JwtSettings>()!;
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidateAudience = true,
                    ValidateLifetime = true,
                    ValidateIssuerSigningKey = true,
                    ValidIssuer = jwtSettings.Issuer,
                    ValidAudience = jwtSettings.Audience,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSettings.SecurityKey))
                };

                options.Events = new JwtBearerEvents
                {
                    OnMessageReceived = context =>
                    {
                        var accessToken = context.Request.Query["access_token"];
                        var path = context.HttpContext.Request.Path;

                        if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs"))
                        {
                            context.Token = accessToken;
                        }

                        return Task.CompletedTask;
                    }
                };
            });

            services.AddAuthorization();

            return services;
        }
    }
}
