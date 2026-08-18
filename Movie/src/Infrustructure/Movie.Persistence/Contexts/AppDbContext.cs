using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Movie.Domain.Models.Billing;
using Movie.Domain.Models.Common;
using Movie.Domain.Models.Content;
using Movie.Domain.Models.Duel;
using Movie.Domain.Models.Gamification;
using Movie.Domain.Models.Identity;
using Movie.Domain.Models.Social;
using Movie.Domain.Models.Store;
using Movie.Domain.Models.Voting;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Persistence.Contexts
{
    public class AppDbContext : IdentityDbContext<AppUser, IdentityRole<Guid>, Guid>
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
        {
        }

        // Content
        public DbSet<Film> Films { get; set; }
        public DbSet<Series> Series { get; set; }
        public DbSet<Season> Seasons { get; set; }
        public DbSet<Episode> Episodes { get; set; }
        public DbSet<Category> Categories { get; set; }
        public DbSet<Country> Countries { get; set; }
        public DbSet<FilmCategory> FilmCategories { get; set; }
        public DbSet<SeriesCategory> SeriesCategories { get; set; }
        public DbSet<WatchHistory> WatchHistories { get; set; }
        public DbSet<Actor> Actors { get; set; }
        public DbSet<FilmCast> FilmCasts { get; set; }
        public DbSet<SeriesCast> SeriesCasts { get; set; }
        public DbSet<Review> Reviews { get; set; }
        public DbSet<FilmWatchlist> FilmWatchlists { get; set; }
        public DbSet<SeriesWatchlist> SeriesWatchlists { get; set; }
        public DbSet<UserList> UserLists { get; set; }
        public DbSet<UserListItem> UserListItems { get; set; }

        // Social
        public DbSet<Group> Groups { get; set; }
        public DbSet<GroupMember> GroupMembers { get; set; }
        public DbSet<GroupMessage> GroupMessages { get; set; }
        public DbSet<GroupReport> GroupReports { get; set; }
        public DbSet<GroupWarning> GroupWarnings { get; set; }
        public DbSet<GroupBan> GroupBans { get; set; }
        public DbSet<Notification> Notifications { get; set; }
        public DbSet<UserFollow> UserFollows { get; set; }
        public DbSet<Channel> Channels { get; set; }
        public DbSet<ChannelPost> ChannelPosts { get; set; }
        public DbSet<ChannelReaction> ChannelReactions { get; set; }
        public DbSet<ChannelSubscription> ChannelSubscriptions { get; set; }

        // Watch Together (synchronized watch rooms)
        public DbSet<WatchRoom> WatchRooms { get; set; }
        public DbSet<WatchRoomParticipant> WatchRoomParticipants { get; set; }

        // Duel
        public DbSet<Tournament> Tournaments { get; set; }
        public DbSet<Duel> Duels { get; set; }
        public DbSet<DuelVote> DuelVotes { get; set; }

        // Voting
        public DbSet<WeeklyMovieVote> WeeklyMovieVotes { get; set; }
        public DbSet<WeeklyMovieResult> WeeklyMovieResults { get; set; }

        // Store
        public DbSet<StoreItem> StoreItems { get; set; }
        public DbSet<UserInventory> UserInventories { get; set; }

        // Gamification (quests / tokens)
        public DbSet<Quest> Quests { get; set; }
        public DbSet<UserQuestProgress> UserQuestProgresses { get; set; }

        // Identity / auth
        public DbSet<RefreshToken> RefreshTokens { get; set; }

        // Billing
        public DbSet<Payment> Payments { get; set; }

        protected override void OnModelCreating(ModelBuilder builder)
        {
            base.OnModelCreating(builder);

            builder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
        }

        public override async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            var entries = ChangeTracker.Entries<BaseEntity>();

            foreach (var entry in entries)
            {
                if (entry.State == EntityState.Added)
                {
                    entry.Entity.CreatedAt = DateTime.UtcNow;
                }
                else if (entry.State == EntityState.Modified)
                {
                    entry.Entity.UpdatedAt = DateTime.UtcNow;
                }
            }

            return await base.SaveChangesAsync(cancellationToken);
        }
    }
}