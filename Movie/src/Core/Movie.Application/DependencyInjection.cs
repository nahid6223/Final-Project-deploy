using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using Movie.Application.Services.Internal.Implementations;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Application.Validators;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application
{
    public static class DependencyInjection
    {
        public static IServiceCollection AddApplication(this IServiceCollection services)
        {
            services.AddValidatorsFromAssemblyContaining<RegisterDtoValidator>();

            services.AddScoped<IAdminUserService, AdminUserService>();
            services.AddScoped<IFilmService, FilmService>();
            services.AddScoped<ICategoryService, CategoryService>();
            services.AddScoped<ICountryService, CountryService>();
            services.AddScoped<ISeriesService, SeriesService>();
            services.AddScoped<ISeasonService, SeasonService>();
            services.AddScoped<IEpisodeService, EpisodeService>();
            services.AddScoped<IAuthService, AuthService>();
            services.AddScoped<IWatchHistoryService, WatchHistoryService>();
            services.AddScoped<ITournamentService, TournamentService>();
            services.AddScoped<IDuelService, DuelService>();
            services.AddScoped<IStoreItemService, StoreItemService>();
            services.AddScoped<IUserInventoryService, UserInventoryService>();
            services.AddScoped<IWeeklyMovieVoteService, WeeklyMovieVoteService>();
            services.AddScoped<IUserProfileService, UserProfileService>();
            services.AddScoped<ISearchService, SearchService>();
            services.AddScoped<IGroupService, GroupService>();
            services.AddScoped<IGroupMemberService, GroupMemberService>();
            services.AddScoped<IGroupPostService, GroupPostService>();
            services.AddScoped<IGroupCommentService, GroupCommentService>();
            services.AddScoped<IReactionService, ReactionService>();
            services.AddScoped<INotificationService, NotificationService>();
            services.AddScoped<IDuelJobService, DuelJobService>();
            services.AddScoped<IStreakJobService, StreakJobService>();
            services.AddScoped<IWeeklyMovieVoteJobService, WeeklyMovieVoteJobService>();
            services.AddScoped<IActorService, ActorService>();
            services.AddScoped<IReviewService, ReviewService>();
            services.AddScoped<IWatchlistService, WatchlistService>();
            services.AddScoped<IStatisticsService, StatisticsService>();

            return services;
        }
    }
}
