# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A .NET 8 Web API backend for a movie/series social platform (Azerbaijani commit messages suggest the product name is "Reel" or similar): browsing films/series, watch history, reviews, watchlists, actor/cast data, weekly movie voting, tournament-style "duels" between films, social groups (posts/comments/reactions), a store/inventory system, and real-time notifications.

Solution file: `Movie/Movie.slnx`. All paths below are relative to `Movie/` unless stated otherwise.

## Build & run

```
dotnet restore Movie/Movie.slnx
dotnet build Movie/Movie.slnx
dotnet run --project Movie/presentation/Movie.API
```

There are no test projects in the solution currently.

EF Core migrations live in `src/Infrustructure/Movie.Persistence/Migrations`. Run migration commands from `Movie/presentation/Movie.API` (the startup project) targeting the Persistence project:

```
dotnet ef migrations add <Name> --project ../../src/Infrustructure/Movie.Persistence --startup-project .
dotnet ef database update --project ../../src/Infrustructure/Movie.Persistence --startup-project .
```

Once running, Swagger UI is available in Development, and the Hangfire dashboard is at `/hangfire` (no auth filter configured — treat as dev-only).

## Architecture

Clean Architecture, four projects wired together via per-layer `DependencyInjection.cs` extension methods (`AddApplication()`, `AddPersistence(configuration)`, `AddInfrastructure(configuration)`), all called from `presentation/Movie.API/Program.cs`:

- **`src/Core/Movie.Domain`** — entities (`Models/{Common,Content,Duel,Identity,Social,Store,Voting}`), repository interfaces (`Interfaces/Repositories`, plus a generic `IRepository<T>` in `Repositories/Generics`), enums. No dependencies on other layers. `AppUser` (Identity) lives here under `Models/Identity`.
- **`src/Core/Movie.Application`** — DTOs (`Dtos/<Feature>`), service interfaces + implementations (`Services/Internal/{Interfaces,Implementations}`), external service interfaces (`Services/External/Interfaces`), FluentValidation validators (`Validators`), settings POCOs (`Settings`). Depends only on Domain.
- **`src/Infrustructure/Movie.Persistence`** — `AppDbContext` (`Contexts/AppDbContext.cs`, extends `IdentityDbContext<AppUser, IdentityRole<Guid>, Guid>`), EF entity configurations (`Configurations`), generic repository base (`Implementations/Generics/Repository.cs`) with per-entity repository implementations, migrations. Registers ASP.NET Identity (`AddIdentity<AppUser, IdentityRole<Guid>>`) and the DbContext (SQL Server via `ConnectionStrings:Default`).
- **`src/Infrustructure/Movie.Infrustructure`** — cross-cutting infrastructure: SignalR (`Realtime/NotificationHub.cs`), other infra services (`Services`). Uses a `FrameworkReference` to `Microsoft.AspNetCore.App` (for SignalR) rather than a package reference.
- **`presentation/Movie.API`** — ASP.NET Core host: `Controllers`, `Middlewares` (custom `GlobalExceptionMiddleware`), `Program.cs` composition root.

Note: despite the folder being named `Infrustructure` (typo), that is the real, committed directory/namespace name — match it exactly rather than "fixing" the spelling.

### Request pipeline (Program.cs)

Swagger/UI (Dev only) → `UseHttpsRedirection` → CORS (`AllowAll` policy — any origin/header/method, credentials allowed) → `GlobalExceptionMiddleware` → `UseAuthentication` → `UseAuthorization` → `MapControllers` → `MapHub<NotificationHub>("/hubs/notifications")` → `UseHangfireDashboard("/hangfire")`.

Auth is JWT Bearer only. The SignalR hub also accepts the JWT via an `access_token` query-string param for `/hubs/*` paths (wired in Infrastructure's `OnMessageReceived`), since browsers can't set an Authorization header on a WebSocket handshake.

On startup, Identity roles `Admin`, `Moderator`, `User` are seeded if missing.

### Adding a new feature end-to-end

Follow the existing per-entity pattern: Domain entity + `I<Entity>Repository` → Persistence `<Entity>Repository : Repository<T>` + EF configuration + register in `Movie.Persistence/DependencyInjection.cs` → Application DTOs + `I<Entity>Service`/`<Entity>Service` + validator + register in `Movie.Application/DependencyInjection.cs` → API controller. Every repository and service is registered explicitly (no assembly scanning), so new ones must be added to the corresponding `DependencyInjection.cs`.

### Background jobs (Hangfire)

Recurring jobs are plain Application-layer services (not a dedicated "Jobs" project), registered via `RecurringJob.AddOrUpdate` in `Program.cs`:

- `process-finished-duels` (hourly) — `IDuelJobService`: closes duels past `EndDate` with no winner by tallying votes (ties favor FilmA), then advances the tournament to the next round once a round completes.
- `check-streaks` (daily) — `IStreakJobService`: resets a user's `CurrentStreak` if they didn't watch anything the prior day, honoring a one-day `HasStreakFreeze` grace period.
- `calculate-weekly-movie-result` (weekly, Sunday) — `IWeeklyMovieVoteJobService`: idempotently tallies the week's `WeeklyMovieVote`s and persists the winner as a `WeeklyMovieResult`.

### Real-time notifications

`NotificationHub` (`[Authorize]`) adds each connection to a group named after the user's `ClaimTypes.NameIdentifier`; there are no client-callable hub methods — it's push-only, driven server-side through `INotificationPusher`/`NotificationPusher`.

### Persistence conventions

`AppDbContext.SaveChangesAsync` auto-stamps `CreatedAt`/`UpdatedAt` on any tracked entity deriving from `BaseEntity` — don't set these manually in services. Entity configurations are auto-applied via `ApplyConfigurationsFromAssembly`, so a new `IEntityTypeConfiguration<T>` in `Configurations` is picked up without further registration.

### Key libraries

EF Core 8 + SQL Server, ASP.NET Identity, JWT Bearer auth, FluentValidation, Hangfire (SQL Server storage), SignalR, Swashbuckle. No AutoMapper/Mapster (mapping is done by hand) and no Serilog (default `Microsoft.Extensions.Logging`).
