using Hangfire;
using Microsoft.AspNetCore.Identity;
using Microsoft.OpenApi.Models;
using Movie.API.Middlewares;
using Movie.Application;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Infrustructure;
using Movie.Infrustructure.Realtime;
using Movie.Persistence;

namespace Movie.API
{
    public class Program
    {
        public static async Task Main(string[] args)
        {
            var builder = WebApplication.CreateBuilder(args);

            // Add services to the container.
            builder.Services.AddControllers();
            builder.Services.AddEndpointsApiExplorer();
            builder.Services.AddSwaggerGen(c =>
            {
                c.SwaggerDoc("v1", new OpenApiInfo { Title = "Apa104 API", Version = "v1" });

                c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
                {
                    Description = "JWT Authorization header istifadə edərək giriş et. Nümunə: 'Bearer {token}'",
                    Name = "Authorization",
                    In = ParameterLocation.Header,
                    Type = SecuritySchemeType.Http,
                    Scheme = "Bearer"
                });

                c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
            });

            builder.Services.AddApplication();
            builder.Services.AddPersistence(builder.Configuration);
            builder.Services.AddInfrastructure(builder.Configuration);

            builder.Services.AddHangfire(config => config
                .SetDataCompatibilityLevel(CompatibilityLevel.Version_180)
                .UseSimpleAssemblyNameTypeSerializer()
                .UseRecommendedSerializerSettings()
                .UseSqlServerStorage(builder.Configuration.GetConnectionString("Default")));

            builder.Services.AddHangfireServer();

            builder.Services.AddCors(options =>
            {
                options.AddPolicy("AllowAll", policy =>
                {
                    policy.SetIsOriginAllowed(_ => true)
                          .AllowAnyHeader()
                          .AllowAnyMethod()
                          .AllowCredentials();
                });
            });

            var app = builder.Build();

            // Configure the HTTP request pipeline.
            if (app.Environment.IsDevelopment())
            {
                app.UseSwagger();
                app.UseSwaggerUI();
            }

            app.UseHttpsRedirection();

            app.UseCors("AllowAll");

            app.UseMiddleware<GlobalExceptionMiddleware>();

            app.UseAuthentication();
            app.UseAuthorization();

            app.MapControllers();

            app.MapHub<NotificationHub>("/hubs/notifications");
            app.MapHub<GroupChatHub>("/hubs/group-chat");

            app.UseHangfireDashboard("/hangfire");

            using (var scope = app.Services.CreateScope())
            {
                var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
                string[] roles = { "Admin", "Moderator", "User" };
                foreach (var role in roles)
                {
                    if (!await roleManager.RoleExistsAsync(role))
                        await roleManager.CreateAsync(new IdentityRole<Guid>(role));
                }
            }

            using (var scope = app.Services.CreateScope())
            {
                RecurringJob.AddOrUpdate<IDuelJobService>(
                    "process-finished-duels",
                    service => service.ProcessFinishedDuelsAsync(),
                    Cron.Hourly);
            }

            using (var scope = app.Services.CreateScope())
            {
                RecurringJob.AddOrUpdate<IDuelJobService>(
                    "process-finished-duels",
                    service => service.ProcessFinishedDuelsAsync(),
                    Cron.Hourly);

                RecurringJob.AddOrUpdate<IStreakJobService>(
                    "check-streaks",
                    service => service.CheckStreaksAsync(),
                    Cron.Daily);

                RecurringJob.AddOrUpdate<IWeeklyMovieVoteJobService>(
                    "calculate-weekly-movie-result",
                    service => service.CalculateWeeklyResultAsync(),
                    Cron.Weekly(DayOfWeek.Sunday));

                // Notify users whose group bans have naturally expired (checked every minute
                // so short/test bans are announced promptly).
                RecurringJob.AddOrUpdate<IGroupBanJobService>(
                    "notify-expired-group-bans",
                    service => service.NotifyExpiredBansAsync(),
                    Cron.Minutely());
            }

            app.Run();
        }
    }
}