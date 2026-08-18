using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Identity;
using Movie.Persistence.Contexts;
using Movie.Persistence.Implementations;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Persistence
{
    public static class DependencyInjection
    {
        public static IServiceCollection AddPersistence(this IServiceCollection services, IConfiguration configuration)
        {
            services.AddDbContext<AppDbContext>(options =>
            {
                options.UseSqlServer(configuration.GetConnectionString("Default"));
            });


            services.AddIdentity<AppUser, IdentityRole<Guid>>(options =>
            {
                options.Password.RequireDigit = true;
                options.Password.RequiredLength = 6;
                options.Password.RequireUppercase = false;
                options.Password.RequireNonAlphanumeric = false;
                options.User.RequireUniqueEmail = true;
            })
            .AddEntityFrameworkStores<AppDbContext>()
            .AddDefaultTokenProviders();

            services.AddScoped<IFilmRepository, FilmRepository>();
            services.AddScoped<ICategoryRepository, CategoryRepository>();
            services.AddScoped<ICountryRepository, CountryRepository>();
            services.AddScoped<ISeriesRepository, SeriesRepository>();
            services.AddScoped<ISeasonRepository, SeasonRepository>();
            services.AddScoped<IEpisodeRepository, EpisodeRepository>();
            services.AddScoped<IWatchHistoryRepository, WatchHistoryRepository>();
            services.AddScoped<ITournamentRepository, TournamentRepository>();
            services.AddScoped<IDuelRepository, DuelRepository>();
            services.AddScoped<IDuelVoteRepository, DuelVoteRepository>();
            services.AddScoped<IStoreItemRepository, StoreItemRepository>();
            services.AddScoped<IUserInventoryRepository, UserInventoryRepository>();
            services.AddScoped<IWeeklyMovieVoteRepository, WeeklyMovieVoteRepository>();
            services.AddScoped<IWeeklyMovieResultRepository, WeeklyMovieResultRepository>();
            services.AddScoped<IGroupRepository, GroupRepository>();
            services.AddScoped<IGroupMemberRepository, GroupMemberRepository>();
            services.AddScoped<IGroupMessageRepository, GroupMessageRepository>();
            services.AddScoped<IGroupReportRepository, GroupReportRepository>();
            services.AddScoped<IGroupWarningRepository, GroupWarningRepository>();
            services.AddScoped<IGroupBanRepository, GroupBanRepository>();
            services.AddScoped<INotificationRepository, NotificationRepository>();
            services.AddScoped<IActorRepository, ActorRepository>();
            services.AddScoped<IFilmCastRepository, FilmCastRepository>();
            services.AddScoped<ISeriesCastRepository, SeriesCastRepository>();
            services.AddScoped<IReviewRepository, ReviewRepository>();
            services.AddScoped<IFilmWatchlistRepository, FilmWatchlistRepository>();
            services.AddScoped<IUserFollowRepository, UserFollowRepository>();
            services.AddScoped<IChannelRepository, ChannelRepository>();
            services.AddScoped<IChannelPostRepository, ChannelPostRepository>();
            services.AddScoped<IChannelReactionRepository, ChannelReactionRepository>();
            services.AddScoped<IChannelSubscriptionRepository, ChannelSubscriptionRepository>();
            services.AddScoped<ISeriesWatchlistRepository, SeriesWatchlistRepository>();
            services.AddScoped<IUserListRepository, UserListRepository>();
            services.AddScoped<IUserListItemRepository, UserListItemRepository>();
            services.AddScoped<IRefreshTokenRepository, RefreshTokenRepository>();
            services.AddScoped<IQuestRepository, QuestRepository>();
            services.AddScoped<IUserQuestProgressRepository, UserQuestProgressRepository>();
            services.AddScoped<IPaymentRepository, PaymentRepository>();
            services.AddScoped<IWatchRoomRepository, WatchRoomRepository>();
            services.AddScoped<IWatchRoomParticipantRepository, WatchRoomParticipantRepository>();

            return services;
        }
    }
}
