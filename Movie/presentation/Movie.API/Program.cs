using Hangfire;
using Microsoft.AspNetCore.Identity;
using Microsoft.OpenApi.Models;
using Movie.API.Middlewares;
using Movie.API.Seeding;
using Movie.Application;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Application.Settings;
using Movie.Infrustructure;
using Movie.Infrustructure.Realtime;
using Movie.Persistence;
using Movie.Persistence.Contexts;
using Movie.Domain.Models.Store;
using Movie.Domain.Enums;
using Microsoft.EntityFrameworkCore;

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
                    // REST calls now reach the API same-origin via the Vite proxy, so they don't
                    // hit CORS. This policy still matters for the cross-origin SignalR handshake
                    // (hubs auth by access_token, not the cookie) and any direct browser testing.
                    // Explicit origins + AllowCredentials (a wildcard origin is rejected with credentials).
                    policy.WithOrigins("http://localhost:5173")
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

            // Authenticated JSON API: never let the browser OR an intermediary (the production
            // reverse proxy / CDN in the Docker stack) cache API responses. React Query is the
            // client-side cache of record; a stale HTTP-layer cache in production was serving
            // out-of-date /Quests/me and /Users/me after a claim (invalidate→refetch hit a cached
            // 200 instead of Kestrel), which never reproduced on dev (the Vite proxy doesn't cache).
            // `no-store` makes every refetch reach the origin and get the fresh Tokens/quest state.
            app.Use(async (context, next) =>
            {
                context.Response.OnStarting(() =>
                {
                    var headers = context.Response.Headers;
                    headers["Cache-Control"] = "no-store, no-cache, must-revalidate";
                    headers["Pragma"] = "no-cache";
                    return Task.CompletedTask;
                });
                await next();
            });

            app.UseCors("AllowAll");

            app.UseMiddleware<GlobalExceptionMiddleware>();

            app.UseAuthentication();
            app.UseAuthorization();

            app.MapControllers();

            app.MapHub<NotificationHub>("/hubs/notifications");
            app.MapHub<GroupChatHub>("/hubs/group-chat");
            app.MapHub<WatchRoomHub>("/hubs/watchroom");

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

            // Data-only reference seeds (Countries, Categories) — idempotent, extracted to a
            // seeder class to keep this file readable given the ~195-row country dataset.
            await DataSeeder.SeedReferenceDataAsync(app.Services);

            // Seed a handful of sample store items so the Store page has something to
            // display. Data-only seed (no schema change): runs once when the table is empty.
            using (var scope = app.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                if (!await db.StoreItems.AnyAsync())
                {
                    var now = DateTime.UtcNow;
                    StoreItem Item(string name, string? desc, string? icon, int price, StoreItemType type) => new()
                    {
                        Id = Guid.NewGuid(),
                        Name = name,
                        Description = desc,
                        IconUrl = icon,
                        Price = price,
                        Type = type,
                        IsActive = true,
                        IsLimited = false,
                        CreatedAt = now
                    };

                    db.StoreItems.AddRange(
                        // Profile frames (ascending rarity)
                        Item("Crimson Halo", "A soft crimson glow that haloes your avatar.", null, 80, StoreItemType.ProfileFrame),
                        Item("Gold Ring", "A polished gold ring for a classic, premium look.", null, 150, StoreItemType.ProfileFrame),
                        Item("Neon Pulse", "An animated neon outline that pulses with energy.", null, 250, StoreItemType.ProfileFrame),
                        Item("Shattered Glass", "A cracked-glass frame for a bold, edgy profile.", null, 400, StoreItemType.ProfileFrame),
                        // Text colors
                        Item("Blood Red", "Paint your username in the signature REEL red.", null, 50, StoreItemType.TextColor),
                        Item("Electric Blue", "A vivid electric-blue tint for your name.", null, 90, StoreItemType.TextColor),
                        Item("Toxic Green", "A radioactive green that's impossible to miss.", null, 140, StoreItemType.TextColor),
                        Item("Royal Purple", "A regal purple hue worthy of true royalty.", null, 220, StoreItemType.TextColor),
                        // Emojis (glyph doubles as the icon)
                        Item("🎬 Director", "Show off your inner filmmaker with a clapboard flair.", "🎬", 60, StoreItemType.Emoji),
                        Item("⭐ Star", "A shining star to mark your standout taste.", "⭐", 70, StoreItemType.Emoji),
                        Item("🍿 Popcorn", "The essential snack for every movie night.", "🍿", 80, StoreItemType.Emoji),
                        Item("👑 Legend", "A crown reserved for the platform's legends.", "👑", 300, StoreItemType.Emoji),
                        // Accessories
                        Item("Vintage Clapperboard", "A collectible clapperboard from cinema's golden age.", "🎞️", 120, StoreItemType.Accessory),
                        Item("Film Reel Pin", "A pin shaped like a classic projector film reel.", "📽️", 200, StoreItemType.Accessory),
                        Item("Golden Ticket", "A rare golden ticket that flaunts your VIP status.", "🎫", 350, StoreItemType.Accessory),
                        // Consumable
                        Item("Streak Freeze", "Freeze your streak for one day so a miss won't break it.", "❄️", 100, StoreItemType.StreakFreeze)
                    );

                    await db.SaveChangesAsync();
                }

                // Idempotent top-up (runs even when the store was seeded before this shipped): ensure the
                // exclusive Pro Plus profile frame exists. It is subscription-granted, never token-bought.
                if (!await db.StoreItems.AnyAsync(i => i.IsSubscriptionExclusive && i.Type == StoreItemType.ProfileFrame))
                {
                    db.StoreItems.Add(new StoreItem
                    {
                        Id = Guid.NewGuid(),
                        Name = SubscriptionPolicy.ProPlusFrameName,
                        Description = SubscriptionPolicy.ProPlusFrameDescription,
                        IconUrl = null,
                        Price = 0,
                        Type = StoreItemType.ProfileFrame,
                        IsActive = true,
                        IsLimited = false,
                        IsSubscriptionExclusive = true,
                        CreatedAt = DateTime.UtcNow,
                    });
                    await db.SaveChangesAsync();
                }

                // Idempotent top-up: premium cosmetics (animated / gradient / glow), added after the
                // initial seed. Insert any missing by name so existing databases pick them up too.
                // Priced above the flat colours / simple rings to read as more premium.
                var premiumCosmetics = new (string Name, string Desc, int Price, StoreItemType Type)[]
                {
                    ("Aurora Stream", "An animated rainbow that flows through your name.", 600, StoreItemType.TextColor),
                    ("Molten Gold", "A polished, metallic-gold gradient for your name.", 500, StoreItemType.TextColor),
                    ("Neon Voltage", "A glowing electric-cyan neon that lights up your name.", 320, StoreItemType.TextColor),
                    ("Prism Halo", "A spinning rainbow-gradient ring around your avatar.", 650, StoreItemType.ProfileFrame),
                    ("Neon Circuit", "A pulsing neon ring that glows around your avatar.", 450, StoreItemType.ProfileFrame),
                    ("Pixel Edge", "A retro squared frame with a pixel-art edge.", 400, StoreItemType.ProfileFrame),
                };
                foreach (var (name, desc, price, type) in premiumCosmetics)
                {
                    if (await db.StoreItems.AnyAsync(i => i.Name == name)) continue;
                    db.StoreItems.Add(new StoreItem
                    {
                        Id = Guid.NewGuid(),
                        Name = name,
                        Description = desc,
                        IconUrl = null,
                        Price = price,
                        Type = type,
                        IsActive = true,
                        IsLimited = false,
                        CreatedAt = DateTime.UtcNow,
                    });
                }
                await db.SaveChangesAsync();

                // Remove the retired "Crown Royale" frame if an earlier seed added it — delete any
                // inventory rows referencing it first to satisfy the FK. Idempotent (no-op if absent).
                var retiredFrame = await db.StoreItems.FirstOrDefaultAsync(i => i.Name == "Crown Royale");
                if (retiredFrame != null)
                {
                    var refs = await db.Set<UserInventory>().Where(inv => inv.StoreItemId == retiredFrame.Id).ToListAsync();
                    if (refs.Count > 0) db.Set<UserInventory>().RemoveRange(refs);
                    db.StoreItems.Remove(retiredFrame);
                    await db.SaveChangesAsync();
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

                // Runs at 00:00 UTC daily. Pinned to UTC explicitly so the reset job's day boundary is
                // the SAME UTC midnight the streak increment logic uses — the two can't drift apart even
                // if the server's local timezone or a Hangfire default ever changes.
                RecurringJob.AddOrUpdate<IStreakJobService>(
                    "check-streaks",
                    service => service.CheckStreaksAsync(),
                    Cron.Daily,
                    new RecurringJobOptions { TimeZone = TimeZoneInfo.Utc });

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

                // Reap stale (24h idle) and orphaned (zero live seats) watch rooms — the safety net
                // for connections that dropped without firing OnDisconnectedAsync.
                RecurringJob.AddOrUpdate<IWatchRoomCleanupJobService>(
                    "cleanup-stale-watch-rooms",
                    service => service.CleanupStaleRoomsAsync(),
                    "*/30 * * * *");
            }

            app.Run();
        }
    }
}