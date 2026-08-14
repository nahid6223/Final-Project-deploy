using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Movie.Application.Dtos.Quest;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Gamification;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    /// <summary>
    /// Evaluates quest completion against existing tracking data and auto-credits Tokens. All triggers
    /// map to a "currently satisfied?" check (no new event storage). Tiered quests are one Quest row per
    /// threshold; a completed tier = a UserQuestProgress row. See <see cref="IQuestService"/>.
    /// </summary>
    public class QuestService : IQuestService
    {
        private readonly IQuestRepository _questRepo;
        private readonly IUserQuestProgressRepository _progressRepo;
        private readonly IWatchHistoryRepository _watchHistoryRepo;
        private readonly IEpisodeRepository _episodeRepo;
        private readonly IUserFollowRepository _followRepo;
        private readonly IReviewRepository _reviewRepo;
        private readonly IFilmWatchlistRepository _filmWatchlistRepo;
        private readonly ISeriesWatchlistRepository _seriesWatchlistRepo;
        private readonly IUserListRepository _userListRepo;
        private readonly IGroupRepository _groupRepo;
        private readonly IGroupMessageRepository _groupMessageRepo;
        private readonly IWeeklyMovieResultRepository _weeklyResultRepo;
        private readonly UserManager<AppUser> _userManager;

        public QuestService(
            IQuestRepository questRepo,
            IUserQuestProgressRepository progressRepo,
            IWatchHistoryRepository watchHistoryRepo,
            IEpisodeRepository episodeRepo,
            IUserFollowRepository followRepo,
            IReviewRepository reviewRepo,
            IFilmWatchlistRepository filmWatchlistRepo,
            ISeriesWatchlistRepository seriesWatchlistRepo,
            IUserListRepository userListRepo,
            IGroupRepository groupRepo,
            IGroupMessageRepository groupMessageRepo,
            IWeeklyMovieResultRepository weeklyResultRepo,
            UserManager<AppUser> userManager)
        {
            _questRepo = questRepo;
            _progressRepo = progressRepo;
            _watchHistoryRepo = watchHistoryRepo;
            _episodeRepo = episodeRepo;
            _followRepo = followRepo;
            _reviewRepo = reviewRepo;
            _filmWatchlistRepo = filmWatchlistRepo;
            _seriesWatchlistRepo = seriesWatchlistRepo;
            _userListRepo = userListRepo;
            _groupRepo = groupRepo;
            _groupMessageRepo = groupMessageRepo;
            _weeklyResultRepo = weeklyResultRepo;
            _userManager = userManager;
        }

        // Display metadata for tiered tracks (their individual tier Quest rows share an icon).
        private static readonly Dictionary<QuestTriggerType, (string Title, string Description, string Icon)> TieredMeta = new()
        {
            [QuestTriggerType.CountriesUnlocked] = ("Explore the Map", "Unlock countries by completing titles from around the world", "🌍"),
            [QuestTriggerType.FollowersGained] = ("Grow your audience", "Gain followers on your profile", "👥"),
            [QuestTriggerType.FilmsWatched] = ("Film buff", "Complete films to level up", "🎬"),
            [QuestTriggerType.SeriesCompleted] = ("Binge master", "Finish series to level up", "📺"),
        };

        public Task EvaluateAsync(Guid userId, QuestTriggerType trigger) => EvaluateInternalAsync(userId, trigger, credit: true);

        public async Task RunBaselineAsync()
        {
            // Guard: run exactly once. As soon as any progress row exists the baseline is considered done,
            // so pre-existing users are snapshotted (uncredited) on the first startup after ship and never after.
            if (await _progressRepo.AnyAsync(_ => true)) return;

            var userIds = await _userManager.Users.Select(u => u.Id).ToListAsync();
            foreach (var uid in userIds)
                foreach (QuestTriggerType trigger in Enum.GetValues(typeof(QuestTriggerType)))
                    await EvaluateInternalAsync(uid, trigger, credit: false);
        }

        // ---- core evaluation -------------------------------------------------------------------

        private async Task EvaluateInternalAsync(Guid userId, QuestTriggerType trigger, bool credit)
        {
            try
            {
                var quests = (await _questRepo.GetAllAsync(q => q.TriggerType == trigger))
                    .OrderBy(q => q.TierThreshold ?? 0)
                    .ToList();
                if (quests.Count == 0) return;

                var questIds = quests.Select(q => q.Id).ToList();
                var existing = await _progressRepo.GetAllAsync(p => p.UserId == userId && questIds.Contains(p.QuestId));

                switch (quests[0].Type)
                {
                    case QuestType.OneTime:
                        {
                            // One-time quests are MANUAL-claim too: completion records the quest as reached
                            // (autoGrant:false) and withholds the reward until a claim call.
                            var q = quests[0];
                            if (existing.Any(e => e.QuestId == q.Id)) return;
                            if (await IsOneTimeSatisfiedAsync(userId, trigger))
                                await CompleteAsync(userId, q, 0, null, credit, autoGrant: false);
                            break;
                        }
                    case QuestType.Tiered:
                        {
                            // Tiered milestones are MANUAL-claim: crossing a threshold only records the tier
                            // as reached (autoGrant:false) — the reward waits for a claim call. Only the
                            // Repeatable (Weekly Winner) quest keeps its original instant credit.
                            var metric = await ComputeTierMetricAsync(userId, trigger);
                            foreach (var q in quests)
                            {
                                if (q.TierThreshold is int th && metric >= th && existing.All(e => e.QuestId != q.Id))
                                    await CompleteAsync(userId, q, th, null, credit, autoGrant: false);
                            }
                            break;
                        }
                    case QuestType.Repeatable:
                        {
                            var q = quests[0];
                            var winnerFilmId = await GetCurrentWeekWinnerFilmIdAsync();
                            if (winnerFilmId == null) return;
                            var cycleKey = CurrentWeekKey();
                            if (existing.Any(e => e.QuestId == q.Id && e.CycleKey == cycleKey)) return;
                            if (await HasCompletedFilmAsync(userId, winnerFilmId.Value))
                                await CompleteAsync(userId, q, 0, cycleKey, credit, autoGrant: true);
                            break;
                        }
                }
            }
            catch
            {
                // Quests are a side effect of the user's real action — never let a quest failure surface.
            }
        }

        private async Task CompleteAsync(Guid userId, Quest quest, int tier, string? cycleKey, bool credit, bool autoGrant)
        {
            // A row is left UNCLAIMED (ClaimedAt = null → claimable) only for a manual-claim quest reached
            // through real play post-ship (autoGrant:false, credit:true). Everything else — instant-credit
            // quests, and any baseline pass (credit:false, which must never pay out retroactively) — is
            // stamped claimed immediately so it can never later be claimed for tokens.
            var now = DateTime.UtcNow;
            var leaveUnclaimed = !autoGrant && credit;

            var row = new UserQuestProgress
            {
                UserId = userId,
                QuestId = quest.Id,
                CompletedAt = now,
                CurrentTier = tier,
                CycleKey = cycleKey,
                Credited = false,
                ClaimedAt = leaveUnclaimed ? (DateTime?)null : now,
            };

            // Only instant-credit quests pay out here; manual-claim rewards are released by ClaimTierAsync.
            if (autoGrant && credit && quest.TokenReward > 0)
            {
                var user = await _userManager.FindByIdAsync(userId.ToString());
                if (user != null)
                {
                    user.Tokens += quest.TokenReward;
                    await _userManager.UpdateAsync(user);
                    row.Credited = true;
                }
            }

            await _progressRepo.AddAsync(row);
            await _progressRepo.SaveChangesAsync();
        }

        // ---- satisfaction checks ---------------------------------------------------------------

        private async Task<bool> IsOneTimeSatisfiedAsync(Guid userId, QuestTriggerType trigger) => trigger switch
        {
            QuestTriggerType.FirstLogin => true, // the user exists / reached the login hook
            QuestTriggerType.FirstGroup => await _groupRepo.AnyAsync(g => g.OwnerId == userId),
            QuestTriggerType.FirstReview => await _reviewRepo.AnyAsync(r => r.UserId == userId),
            QuestTriggerType.FirstWatchlist =>
                await _filmWatchlistRepo.AnyAsync(w => w.UserId == userId) ||
                await _seriesWatchlistRepo.AnyAsync(w => w.UserId == userId),
            QuestTriggerType.FirstList => await _userListRepo.AnyAsync(l => l.UserId == userId),
            QuestTriggerType.FirstComment => await _groupMessageRepo.AnyAsync(m => m.SenderId == userId),
            QuestTriggerType.CompleteProfile => await IsProfileCompleteAsync(userId),
            // Subscription achievements: satisfied by the user's CURRENT tier. Pro Plus subsumes Pro,
            // so ">= Pro" completes "Become Pro" for both Pro and Pro Plus subscribers.
            QuestTriggerType.BecamePro => await HasAtLeastTierAsync(userId, SubscriptionTier.Pro),
            QuestTriggerType.BecameProPlus => await HasAtLeastTierAsync(userId, SubscriptionTier.ProPlus),
            _ => false,
        };

        private async Task<bool> HasAtLeastTierAsync(Guid userId, SubscriptionTier min)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            return user != null && user.SubscriptionTier >= min;
        }

        private async Task<bool> IsProfileCompleteAsync(Guid userId)
        {
            var user = await _userManager.FindByIdAsync(userId.ToString());
            return user != null
                && !string.IsNullOrWhiteSpace(user.Bio)
                && !string.IsNullOrWhiteSpace(user.ProfilePictureUrl);
        }

        private async Task<int> ComputeTierMetricAsync(Guid userId, QuestTriggerType trigger) => trigger switch
        {
            QuestTriggerType.FollowersGained => await _followRepo.CountAsync(f => f.FollowingId == userId && f.Status == Movie.Domain.Enums.FollowStatus.Accepted),
            QuestTriggerType.FilmsWatched => await _watchHistoryRepo
                .GetAll(w => w.UserId == userId && w.IsCompleted && w.FilmId != null)
                .Select(w => w.FilmId!.Value).Distinct().CountAsync(),
            QuestTriggerType.CountriesUnlocked => await CountUnlockedCountriesAsync(userId),
            QuestTriggerType.SeriesCompleted => await CountCompletedSeriesAsync(userId),
            _ => 0,
        };

        private async Task<int> CountUnlockedCountriesAsync(Guid userId)
        {
            var completed = await _watchHistoryRepo.GetAllAsync(
                predicate: w => w.UserId == userId && w.IsCompleted,
                include: q => q
                    .Include(w => w.Film)
                    .Include(w => w.Episode)
                        .ThenInclude(e => e!.Season)
                            .ThenInclude(s => s.Series));

            var countryIds = new HashSet<Guid>();
            foreach (var h in completed)
            {
                if (h.Film != null) countryIds.Add(h.Film.CountryId);
                else if (h.Episode?.Season?.Series != null) countryIds.Add(h.Episode.Season.Series.CountryId);
            }
            return countryIds.Count;
        }

        private async Task<int> CountCompletedSeriesAsync(Guid userId)
        {
            var watchedSeriesIds = await _watchHistoryRepo
                .GetAll(w => w.UserId == userId && w.IsCompleted && w.EpisodeId != null)
                .Select(w => w.Episode!.Season.SeriesId)
                .Distinct()
                .ToListAsync();
            if (watchedSeriesIds.Count == 0) return 0;

            var totals = await _episodeRepo
                .GetAll(e => watchedSeriesIds.Contains(e.Season.SeriesId))
                .GroupBy(e => e.Season.SeriesId)
                .Select(g => new { SeriesId = g.Key, Total = g.Count() })
                .ToListAsync();

            var userCompleted = await _watchHistoryRepo
                .GetAll(w => w.UserId == userId && w.IsCompleted && w.EpisodeId != null
                             && watchedSeriesIds.Contains(w.Episode!.Season.SeriesId))
                .GroupBy(w => w.Episode!.Season.SeriesId)
                .Select(g => new { SeriesId = g.Key, Done = g.Count() })
                .ToListAsync();
            var doneLookup = userCompleted.ToDictionary(x => x.SeriesId, x => x.Done);

            return totals.Count(t => t.Total > 0 && doneLookup.TryGetValue(t.SeriesId, out var d) && d == t.Total);
        }

        private async Task<Guid?> GetCurrentWeekWinnerFilmIdAsync()
        {
            var weekStart = CurrentWeekStart();
            var result = await _weeklyResultRepo.GetAsync(r => r.WeekStartDate == weekStart);
            return result?.WinnerFilmId;
        }

        private async Task<bool> HasCompletedFilmAsync(Guid userId, Guid filmId) =>
            await _watchHistoryRepo.AnyAsync(w => w.UserId == userId && w.IsCompleted && w.FilmId == filmId);

        // Monday-start week, matching WeeklyMovieVoteJobService.GetCurrentWeekStart and the stats convention.
        private static DateTime CurrentWeekStart()
        {
            var today = DateTime.UtcNow.Date;
            var diff = (7 + (today.DayOfWeek - DayOfWeek.Monday)) % 7;
            return today.AddDays(-diff);
        }

        private static string CurrentWeekKey() => CurrentWeekStart().ToString("yyyy-MM-dd");

        // ---- Tasks page projection -------------------------------------------------------------

        public async Task<QuestsOverviewDto> GetMyQuestsAsync(Guid userId)
        {
            var allQuests = (await _questRepo.GetAllAsync()).ToList();
            var progress = await _progressRepo.GetAllAsync(p => p.UserId == userId);
            var doneByQuest = progress.GroupBy(p => p.QuestId).ToDictionary(g => g.Key, g => g.ToList());
            var user = await _userManager.FindByIdAsync(userId.ToString());

            // One-time
            var oneTime = allQuests
                .Where(q => q.Type == QuestType.OneTime)
                .OrderBy(q => q.SortOrder)
                .Select(q => BuildOneTimeDto(q, doneByQuest.TryGetValue(q.Id, out var rows) ? rows.First() : null))
                .ToList();

            // Tiered — one card per track, built via the shared builder so the claim endpoint returns
            // the exact same shape.
            var tieredTriggers = allQuests.Where(q => q.Type == QuestType.Tiered)
                .GroupBy(q => q.TriggerType)
                .OrderBy(g => g.Min(q => q.SortOrder))
                .Select(g => g.Key)
                .ToList();
            var tiered = new List<TieredQuestDto>();
            foreach (var trigger in tieredTriggers)
            {
                var dto = await BuildTieredDtoAsync(userId, trigger);
                if (dto != null) tiered.Add(dto);
            }

            // Repeatable
            var winnerFilmId = await GetCurrentWeekWinnerFilmIdAsync();
            var cycleKey = CurrentWeekKey();
            var repeatable = allQuests
                .Where(q => q.Type == QuestType.Repeatable)
                .OrderBy(q => q.SortOrder)
                .Select(q =>
                {
                    var doneThisCycle = doneByQuest.TryGetValue(q.Id, out var rows) && rows.Any(r => r.CycleKey == cycleKey);
                    return new RepeatableQuestDto(q.Id, q.Title, q.Description, q.Icon, q.TokenReward,
                        cycleKey, winnerFilmId != null, doneThisCycle);
                })
                .ToList();

            return new QuestsOverviewDto(oneTime, tiered, repeatable, user?.Tokens ?? 0);
        }

        /// <summary>Projects a single tiered track for a user (reached/claimed per tier + claimable state).
        /// Shared by the board projection and the claim endpoint so both stay in lockstep.</summary>
        private async Task<TieredQuestDto?> BuildTieredDtoAsync(Guid userId, QuestTriggerType trigger)
        {
            var tierQuests = (await _questRepo.GetAllAsync(q => q.Type == QuestType.Tiered && q.TriggerType == trigger))
                .OrderBy(q => q.TierThreshold ?? 0)
                .ToList();
            if (tierQuests.Count == 0) return null;

            var questIds = tierQuests.Select(q => q.Id).ToList();
            var rows = await _progressRepo.GetAllAsync(p => p.UserId == userId && questIds.Contains(p.QuestId));
            var rowByQuest = rows.GroupBy(p => p.QuestId).ToDictionary(g => g.Key, g => g.First());
            var metric = await ComputeTierMetricAsync(userId, trigger);

            var tiers = tierQuests.Select(q =>
            {
                rowByQuest.TryGetValue(q.Id, out var row);
                return new TierDto(q.TierThreshold ?? 0, q.TokenReward, row != null, row?.ClaimedAt != null);
            }).ToList();

            var next = tierQuests.FirstOrDefault(q => (q.TierThreshold ?? 0) > metric && !rowByQuest.ContainsKey(q.Id));
            var meta = TieredMeta.TryGetValue(trigger, out var m) ? m : (tierQuests[0].Title, tierQuests[0].Description, tierQuests[0].Icon);

            // Next claim = lowest reached-but-unclaimed tier (tierQuests is threshold-ascending).
            var nextClaim = tierQuests.FirstOrDefault(q => rowByQuest.TryGetValue(q.Id, out var r) && r.ClaimedAt == null);

            return new TieredQuestDto(
                trigger.ToString(), meta.Item1, meta.Item2, meta.Item3,
                metric, next?.TierThreshold, nextClaim != null, nextClaim?.TokenReward ?? 0, tiers);
        }

        public async Task<ClaimTierResultDto> ClaimTierAsync(Guid userId, QuestTriggerType trigger)
        {
            var tierQuests = (await _questRepo.GetAllAsync(q => q.Type == QuestType.Tiered && q.TriggerType == trigger))
                .OrderBy(q => q.TierThreshold ?? 0)
                .ToList();
            if (tierQuests.Count == 0)
                throw new KeyNotFoundException("Quest not found.");

            var questIds = tierQuests.Select(q => q.Id).ToList();
            var rows = await _progressRepo.GetAllAsync(
                p => p.UserId == userId && questIds.Contains(p.QuestId), enableTracking: true);
            var rowByQuest = rows.GroupBy(p => p.QuestId).ToDictionary(g => g.Key, g => g.First());

            // Lowest reached-but-unclaimed tier — claim exactly one per call.
            var target = tierQuests.FirstOrDefault(q => rowByQuest.TryGetValue(q.Id, out var r) && r.ClaimedAt == null);
            if (target == null)
                throw new InvalidOperationException("No reward available to claim.");

            var row = rowByQuest[target.Id];
            var user = await _userManager.FindByIdAsync(userId.ToString())
                ?? throw new KeyNotFoundException("User not found.");

            var reward = target.TokenReward;
            if (reward > 0)
            {
                user.Tokens += reward;
                await _userManager.UpdateAsync(user);
            }

            row.ClaimedAt = DateTime.UtcNow;
            row.Credited = reward > 0;
            _progressRepo.Update(row);
            await _progressRepo.SaveChangesAsync();

            var dto = await BuildTieredDtoAsync(userId, trigger);
            return new ClaimTierResultDto(reward, user.Tokens, dto!);
        }

        /// <summary>Projects a one-time quest for a user (completed/claimed/claimable). Shared by the board
        /// projection and the claim endpoint so both stay in lockstep.</summary>
        private static OneTimeQuestDto BuildOneTimeDto(Quest quest, UserQuestProgress? row)
        {
            var completed = row != null;
            var claimed = row?.ClaimedAt != null;
            return new OneTimeQuestDto(
                quest.Id, quest.Title, quest.Description, quest.Icon, quest.TokenReward,
                completed, row?.CompletedAt, claimed, completed && !claimed);
        }

        public async Task<ClaimOneTimeResultDto> ClaimOneTimeAsync(Guid userId, Guid questId)
        {
            var quest = (await _questRepo.GetAllAsync(q => q.Id == questId && q.Type == QuestType.OneTime)).FirstOrDefault();
            if (quest == null)
                throw new KeyNotFoundException("Quest not found.");

            var row = (await _progressRepo.GetAllAsync(
                p => p.UserId == userId && p.QuestId == questId, enableTracking: true)).FirstOrDefault();
            if (row == null)
                throw new InvalidOperationException("Quest not completed yet.");
            if (row.ClaimedAt != null)
                throw new InvalidOperationException("Reward already claimed.");

            var user = await _userManager.FindByIdAsync(userId.ToString())
                ?? throw new KeyNotFoundException("User not found.");

            var reward = quest.TokenReward;
            if (reward > 0)
            {
                user.Tokens += reward;
                await _userManager.UpdateAsync(user);
            }

            row.ClaimedAt = DateTime.UtcNow;
            row.Credited = reward > 0;
            _progressRepo.Update(row);
            await _progressRepo.SaveChangesAsync();

            return new ClaimOneTimeResultDto(reward, user.Tokens, BuildOneTimeDto(quest, row));
        }

        // A row with ClaimedAt == null is exactly a reached tier / completed one-time quest awaiting a claim
        // (auto-granted repeatable + baseline rows are always stamped claimed), so this one check covers both.
        public Task<bool> HasClaimableAsync(Guid userId) =>
            _progressRepo.AnyAsync(p => p.UserId == userId && p.ClaimedAt == null);
    }
}
