/**
 * API contract types — transcribed from the backend C# records
 * (Movie.Application.Dtos). The Swagger spec documents only request bodies, so
 * response shapes here come from reading the actual source. Dates arrive as ISO
 * strings over JSON.
 */
import type { Gender, StoreItemType, Rarity, NotificationType, GroupMemberRole, GroupVisibility, GroupReportStatus, ChannelStatus, ReactionType, SubscriptionTier } from './enums';

export type Guid = string;
export type IsoDate = string;

/** Uniform error body the backend returns: { status, message }. */
export interface ApiError {
  status?: number;
  message?: string;
}
export interface MessageResponse {
  message: string;
}

/** Server-side pagination envelope (Films, Series, Actors, Groups, Reviews). */
export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/* ----------------------------- Auth ----------------------------- */
export interface AuthResponse {
  userId: Guid;
  username: string;
  email: string;
  accessToken: string;
}
export interface RegisterDto {
  username: string;
  email: string;
  password: string;
}
export interface LoginDto {
  usernameOrEmail: string;
  password: string;
}
export interface ConfirmEmailDto {
  email: string;
  code: string;
}
export interface ChangePasswordDto {
  currentPassword: string;
  newPassword: string;
}
export interface ForgotPasswordDto {
  email: string;
}
export interface ResetPasswordDto {
  email: string;
  code: string;
  newPassword: string;
}
export interface ChangeEmailRequestDto {
  newEmail: string;
}
export interface ChangeEmailConfirmDto {
  code: string;
}
export interface DeactivateAccountDto {
  currentPassword: string;
}

/* ----------------------------- Users ----------------------------- */
export interface GetProfileDto {
  id: Guid;
  username: string;
  email: string;
  profilePictureUrl?: string | null;
  bio?: string | null;
  points: number;
  tokens: number;
  currentStreak: number;
  longestStreak: number;
  isPrivate: boolean;
  equippedFrameName?: string | null;
  equippedTextColorName?: string | null;
  equippedEmoji?: string | null;
  equippedAccessoryName?: string | null;
}
export interface UpdateProfileDto {
  profilePictureUrl?: string | null;
  bio?: string | null;
  isPrivate?: boolean;
  username?: string | null;
  /** Gate for frame changes — when true, equippedFrameInventoryId is applied (null = unequip). */
  updateFrame?: boolean;
  equippedFrameInventoryId?: Guid | null;
}
/** GET /Users/{userId}/profile — public-safe profile (no email). */
export interface PublicProfileDto {
  id: Guid;
  username: string;
  profilePictureUrl?: string | null;
  bio?: string | null;
  joinedAt: IsoDate;
  totalFilmsWatched: number;
  currentStreak: number;
  points: number;
  isPrivate: boolean;
  followersCount: number;
  followingCount: number;
  /** Whether the acting viewer follows this profile's owner. */
  isFollowedByMe: boolean;
  subscriptionTier: SubscriptionTier;
  equippedFrameName?: string | null;
  /** Viewer has a follow request awaiting this (private) user's approval. */
  hasPendingFollowRequest: boolean;
  equippedTextColorName?: string | null;
  equippedEmoji?: string | null;
  equippedAccessoryName?: string | null;
}
/** Current user's subscription state (GET /Subscriptions/me). */
export interface SubscriptionStatusDto {
  tier: SubscriptionTier;
  tierName: string;
  expiresAt?: IsoDate | null;
  isActive: boolean;
  /** Stripe recurring interval of the active plan ("month"/"year"), or null on Standard. */
  interval?: string | null;
  /** Token-store discount this tier grants, as a percent (0 unless active Pro Plus). */
  storeDiscountPercent: number;
}

/** Billing cadence chosen on the Pricing page and sent to checkout. */
export type BillingInterval = 'monthly' | 'annual';

/** Result of a media upload to S3: the public URL and its kind. */
export interface FileUploadResult {
  url: string;
  kind: 'image' | 'video';
}
export interface CheckoutUrlDto {
  url: string;
}
/** A paid plan with its live Stripe price (unitAmount is in the currency's minor unit, e.g. cents). */
export interface SubscriptionPlanDto {
  tier: SubscriptionTier;
  tierName: string;
  priceId: string;
  unitAmount: number;
  currency: string;
  interval: string;
}
/** One row in a followers/following list. */
export interface FollowUserDto {
  id: Guid;
  username: string;
  profilePictureUrl?: string | null;
  isFollowedByMe: boolean;
}
/** Bare identity shown on a private profile (not privacy-gated). */
export interface MinimalProfileDto {
  id: Guid;
  username: string;
  profilePictureUrl?: string | null;
  isFollowedByMe: boolean;
  /** Viewer has a follow request awaiting this (private) user's approval. */
  hasPendingFollowRequest: boolean;
}

/** Outcome of POST follow: "accepted" (public → instant) or "pending" (private → request sent). */
export interface FollowResultDto {
  status: 'accepted' | 'pending';
}

/** One incoming follow request in a private account's requests inbox. */
export interface FollowRequestDto {
  requesterId: Guid;
  username: string;
  profilePictureUrl?: string | null;
  requestedAt: IsoDate;
}

/* ----------------------------- Channels ----------------------------- */
export interface GetChannelDto {
  id: Guid;
  name: string;
  description?: string | null;
  status: ChannelStatus;
  isRecommended: boolean;
  createdByUserId: Guid;
  createdByUsername: string;
  subscribersCount: number;
  isSubscribedByMe: boolean;
  createdAt: IsoDate;
}
export interface CreateChannelDto {
  name: string;
  description?: string | null;
}
export interface ReactionCountDto {
  type: ReactionType;
  count: number;
}
export interface GetChannelPostDto {
  id: Guid;
  channelId: Guid;
  authorUserId: Guid;
  authorUsername: string;
  authorAvatarUrl?: string | null;
  content?: string | null;
  imageUrl?: string | null;
  /** Total across all reaction types. */
  reactionsCount: number;
  /** Per-type breakdown (only non-zero types). */
  reactionCounts: ReactionCountDto[];
  /** The current viewer's chosen reaction, or null. */
  myReaction?: ReactionType | null;
  isDeleted: boolean;
  deletedByUsername?: string | null;
  createdAt: IsoDate;
}
export interface CreateChannelPostDto {
  content: string;
  imageUrl?: string | null;
}
/** GET /Users/me/streak-status — the signed-in user's daily-watch streak state (for the /streak page). */
export interface StreakStatusDto {
  currentStreak: number;
  longestStreak: number;
  lastWatchDate?: string | null;
  hasStreakFreeze: boolean;
}
/** One title completed on a given day (GET /WatchHistories/me/watched-on). */
export interface WatchedTitleDto {
  type: string; // "film" | "episode"
  contentId: Guid;
  title: string;
  posterUrl?: string | null;
  seriesTitle?: string | null;
  seasonNumber?: number | null;
  episodeNumber?: number | null;
}
export interface NotificationPreferences {
  notifyStreakReminder: boolean;
  notifyStreakLost: boolean;
  notifyGroupPost: boolean;
  notifyGroupComment: boolean;
  notifyDuelResult: boolean;
  notifyWeeklyMovieResult: boolean;
  notifyCountryUnlocked: boolean;
}
/** PUT accepts partial (all fields nullable server-side). */
export type UpdateNotificationPreferencesDto = Partial<NotificationPreferences>;

/* ----------------------------- Admin: users ----------------------------- */
export interface AdminUserListItemDto {
  id: Guid;
  username: string;
  email: string;
  /** Highest role: 'Admin' | 'Moderator' | 'User'. */
  role: string;
  /** true = deactivated. */
  isDeleted: boolean;
}

/* ----------------------------- Admin dashboard ----------------------------- */
export interface DashboardStatsDto {
  totalUsers: number;
  totalFilms: number;
  totalSeries: number;
  paidSubscribers: number; // Pro + Pro Plus
  proSubscribers: number;
  proPlusSubscribers: number;
  newUsersToday: number;
  newUsersThisWeek: number;
}
export interface UserGrowthPointDto {
  date: IsoDate;
  count: number;
}
export interface SubscriptionDistributionDto {
  standard: number;
  pro: number;
  proPlus: number;
}
export interface GenrePopularityItemDto {
  genre: string;
  count: number;
}
export interface RecentUserDto {
  id: Guid;
  username: string;
  email: string;
  createdAt: IsoDate;
}
export interface RecentContentDto {
  id: Guid;
  title: string;
  type: 'Film' | 'Series';
  posterUrl?: string | null;
  createdAt: IsoDate;
}
export interface RecentSubscriptionDto {
  userId: Guid;
  username: string;
  tier: 'Pro' | 'ProPlus';
  startedAt: IsoDate;
}
export interface RevenuePointDto {
  date: IsoDate;
  amount: number; // major currency units (e.g. dollars)
}
export interface MrrDto {
  currentMrr: number;
  currency: string;
  paymentCount: number; // 0 = no payments recorded yet
  trend: RevenuePointDto[];
}

/* ----------------------------- Films ----------------------------- */
export interface GetFilmDto {
  id: Guid;
  title: string;
  description?: string | null;
  releaseDate: IsoDate;
  durationMinutes: number;
  imdbRating?: number | null;
  posterUrl?: string | null;
  trailerUrl?: string | null;
  videoUrl?: string | null;
  logoUrl?: string | null;
  backdropUrl?: string | null;
  countryName: string;
  categoryNames: string[];
  reelRating: number;
  reelRatingCount: number;
  countryId: Guid;
  categoryIds: Guid[];
  tmdbId?: number | null;
}
export interface SimilarFilmDto {
  id: Guid;
  title: string;
  posterUrl?: string | null;
  imdbRating?: number | null;
  reelRating: number;
}
export interface CollectionFilmDto {
  id: Guid;
  title: string;
  posterUrl?: string | null;
  releaseYear?: number | null;
  position: number;
}
export interface CollectionDto {
  collectionId: number;
  name: string;
  films: CollectionFilmDto[];
}
/** A "Coming Soon" item (Home upcoming shelf) — a future-dated Film or Series. */
export interface UpcomingContentDto {
  id: Guid;
  title: string;
  posterUrl?: string | null;
  releaseDate: IsoDate;
  contentType: 'Film' | 'Series';
}
export interface CreateFilmDto {
  title: string;
  description?: string | null;
  releaseDate: IsoDate;
  durationMinutes: number;
  imdbRating?: number | null;
  posterUrl?: string | null;
  trailerUrl?: string | null;
  videoUrl?: string | null;
  logoUrl?: string | null;
  backdropUrl?: string | null;
  countryId: Guid;
  categoryIds?: Guid[] | null;
}
export type UpdateFilmDto = Partial<CreateFilmDto>;

export interface FilmQuery {
  categoryId?: Guid;
  sortBy?: string;
  countryId?: Guid;
  minRating?: number;
  page?: number;
  pageSize?: number;
  /** "Unwatched only" Discover filter — pass with `userId` to exclude the user's watched items. */
  hideWatched?: boolean;
  userId?: Guid;
  /** Admin title search (case-insensitive LIKE on Title). */
  search?: string;
}

/* ----------------------------- Series ----------------------------- */
export interface GetSeriesDto {
  id: Guid;
  title: string;
  description?: string | null;
  releaseDate: IsoDate;
  imdbRating?: number | null;
  posterUrl?: string | null;
  backdropUrl?: string | null;
  trailerUrl?: string | null;
  countryName: string;
  categoryNames: string[];
  seasonsCount: number;
  episodesCount: number;
  reelRating: number;
  reelRatingCount: number;
  countryId: Guid;
  categoryIds: Guid[];
}
export interface SimilarSeriesDto {
  id: Guid;
  title: string;
  posterUrl?: string | null;
  imdbRating?: number | null;
  reelRating: number;
}
export interface CreateSeriesDto {
  title: string;
  description?: string | null;
  releaseDate: IsoDate;
  imdbRating?: number | null;
  posterUrl?: string | null;
  backdropUrl?: string | null;
  trailerUrl?: string | null;
  countryId: Guid;
  categoryIds?: Guid[] | null;
}
export type UpdateSeriesDto = Partial<CreateSeriesDto>;

/* --------------------------- Seasons/Episodes --------------------------- */
export interface GetSeasonDto {
  id: Guid;
  seasonNumber: number;
  seriesId: Guid;
  episodesCount: number;
}
export interface CreateSeasonRequestDto {
  seasonNumber: number;
}
export interface GetEpisodeDto {
  id: Guid;
  episodeNumber: number;
  title: string;
  durationMinutes: number;
  videoUrl?: string | null;
  seasonId: Guid;
}
export interface CreateEpisodeDto {
  episodeNumber: number;
  title?: string | null;
  durationMinutes: number;
  videoUrl?: string | null;
  seasonId: Guid;
}
export interface UpdateEpisodeDto {
  episodeNumber?: number | null;
  title?: string | null;
  durationMinutes?: number | null;
  videoUrl?: string | null;
}

/* ----------------------------- Actors ----------------------------- */
export interface FilmographyItemDto {
  id: Guid;
  title: string;
  type: 'Film' | 'Series';
  posterUrl?: string | null;
  characterName?: string | null;
  releaseDate: IsoDate;
  imdbRating?: number | null;
}
export interface GetActorDto {
  id: Guid;
  fullName: string;
  photoUrl?: string | null;
  bio?: string | null;
  dateOfBirth?: IsoDate | null;
  dateOfDeath?: IsoDate | null;
  countryName?: string | null;
  gender?: Gender | null;
  hasWonOscar: boolean;
  filmography: FilmographyItemDto[];
}
export interface ActorListItemDto {
  id: Guid;
  fullName: string;
  photoUrl?: string | null;
  hasWonOscar: boolean;
  dateOfBirth?: IsoDate | null;
  dateOfDeath?: IsoDate | null;
  countryName?: string | null;
  gender?: Gender | null;
}
export interface CastMemberDto {
  actorId: Guid;
  actorName: string;
  photoUrl?: string | null;
  characterName: string;
  order: number;
}
export interface CreateActorDto {
  fullName: string;
  photoUrl?: string | null;
  bio?: string | null;
  dateOfBirth?: IsoDate | null;
  dateOfDeath?: IsoDate | null;
  countryName?: string | null;
  gender: Gender;
  hasWonOscar: boolean;
}
export type UpdateActorDto = Partial<CreateActorDto>;
export interface AddCastDto {
  actorId: Guid;
  characterName?: string | null;
  order: number;
}
export interface ActorQuery {
  gender?: Gender;
  hasWonOscar?: boolean;
  isAlive?: boolean;
  sortBy?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

/* --------------------------- Categories/Countries --------------------------- */
export interface GetCategoryDto {
  id: Guid;
  name: string;
  description?: string | null;
  slug?: string | null;
}
export interface CreateCategoryDto {
  name: string;
  description?: string | null;
  slug?: string | null;
}
export type UpdateCategoryDto = Partial<CreateCategoryDto>;

export interface GetCountryDto {
  id: Guid;
  name: string;
  code: string;
  flagUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}
export interface GetCountryWithUnlockStatusDto extends GetCountryDto {
  isUnlocked: boolean;
}
export interface MapStatsDto {
  totalCountries: number;
  unlockedCountries: number;
  mostWatchedCountryName?: string | null;
}
export interface CreateCountryDto {
  name: string;
  code?: string | null;
  flagUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}
export type UpdateCountryDto = Partial<CreateCountryDto>;

/* --------------------------- Duels / Tournaments --------------------------- */
export interface GetDuelDto {
  id: Guid;
  tournamentId: Guid;
  filmAId: Guid;
  filmATitle: string;
  filmAVotes: number;
  filmBId: Guid;
  filmBTitle: string;
  filmBVotes: number;
  roundNumber: number;
  positionInRound: number;
  startDate: IsoDate;
  endDate: IsoDate;
  winnerFilmId?: Guid | null;
}
export interface GetTournamentDto {
  id: Guid;
  name: string;
  startDate: IsoDate;
  endDate: IsoDate;
  totalFilms: number;
  winnerFilmId?: Guid | null;
  winnerFilmTitle?: string | null;
}
export interface CreateTournamentDto {
  name: string;
  startDate: IsoDate;
  endDate: IsoDate;
  totalFilms: number;
}
/** Admin "start tournament" — all optional (defaults: 100 films, 24h/round, auto name). */
export interface StartTournamentDto {
  name?: string;
  totalFilms?: number;
  roundDurationHours?: number;
}
/** Admin Round 1 matchup edit — swap either side (null keeps the current film). */
export interface UpdateDuelMatchupDto {
  filmAId?: Guid | null;
  filmBId?: Guid | null;
}
export interface CreateDuelDto {
  tournamentId: Guid;
  filmAId: Guid;
  filmBId: Guid;
  roundNumber: number;
  positionInRound: number;
  startDate: IsoDate;
  endDate: IsoDate;
}
/** IDOR-safe: NO userId — derived server-side from the JWT. */
export interface CreateDuelVoteDto {
  duelId: Guid;
  votedFilmId: Guid;
}

/* --------------------------- Watch history --------------------------- */
export interface ContinueWatchingDto {
  contentId: Guid; // FilmId for films, SeriesId for series
  mediaType: 'Film' | 'Series';
  title: string;
  posterUrl?: string | null;
  episodeId?: Guid | null;
  seasonNumber?: number | null;
  episodeNumber?: number | null;
  episodeTitle?: string | null;
  progressMinutes: number;
  durationMinutes: number;
  progressPercentage: number;
  positionSeconds: number;
  watchedAt: IsoDate;
}
/** IDOR-safe: NO userId — derived server-side from the JWT. */
export interface SaveProgressDto {
  filmId?: Guid | null;
  episodeId?: Guid | null;
  positionSeconds: number;
}
/** IDOR-safe: un-mark watched (keeps the row + PositionSeconds). */
export interface UnwatchDto {
  filmId?: Guid | null;
  episodeId?: Guid | null;
}
export interface GetWatchHistoryDto {
  id: Guid;
  userId: Guid;
  filmId?: Guid | null;
  filmTitle?: string | null;
  episodeId?: Guid | null;
  episodeTitle?: string | null;
  watchedAt: IsoDate;
  progressMinutes: number;
  isCompleted: boolean;
  watchCount: number;
  positionSeconds: number;
  /** Parent series of episodeId (null for film rows) — used to attribute a
   *  completed episode to its series/country. */
  seriesId?: Guid | null;
}
/** Result of toggling a single episode's watched state. */
export interface EpisodeWatchStateDto {
  isCompleted: boolean;
}
/** Aggregate watched state for a season/series: episode total + completed count. */
export interface BulkWatchStateDto {
  total: number;
  watched: number;
}
export interface WatchSummaryDto {
  totalFilmsWatched: number;
  totalEpisodesWatched: number;
  totalSeriesWatched: number;
  totalWatchedMinutes: number;
}
export interface GenreStatDto {
  categoryName: string;
  count: number;
}
/** IDOR-safe: NO userId — derived server-side from the JWT. */
export interface CreateWatchHistoryDto {
  filmId?: Guid | null;
  episodeId?: Guid | null;
  progressMinutes: number;
  isCompleted: boolean;
  /** How many times watched; replaces the stored count (does not accumulate). */
  watchCount?: number;
}

/* --------------------------- Statistics (Wrapped) --------------------------- */
export type StatsScope = 'week' | 'month' | 'year' | 'lifetime';

export interface GenreBreakdownItemDto {
  categoryName: string;
  count: number;
  percentage: number;
}
export interface TopActorDto {
  actorId: Guid;
  fullName: string;
  photoUrl?: string | null;
  appearanceCount: number;
}
export interface MostWatchedCountryDto {
  countryName: string;
  count: number;
}
export interface RatingStyleDto {
  userAverageRating?: number | null;
}
export interface MostRewatchedDto {
  contentType: string; // "Film" | "Series"
  contentId: Guid;
  title: string;
  posterUrl?: string | null;
  watchCount: number;
}
export interface MostActiveDayDto {
  dayName: string; // "Monday" … "Sunday"
  count: number;
  percentage: number; // 0–100
}
/** GET /Users/me/stats — scope-aware "Wrapped" style aggregates (userId from JWT). */
export interface WrappedStatsDto {
  scope: StatsScope;
  year?: number | null;
  totalFilmsWatched: number;
  totalSeriesCompleted: number;
  totalEpisodesWatched: number;
  totalWatchTimeMinutes: number;
  genreBreakdown: GenreBreakdownItemDto[];
  topActor?: TopActorDto | null;
  mostWatchedCountry?: MostWatchedCountryDto | null;
  ratingStyle?: RatingStyleDto | null;
  mostRewatched?: MostRewatchedDto | null;
  mostActiveDay?: MostActiveDayDto | null;
  longestStreak: number;
  pointsEarnedInPeriod: number;
}
/* ------------------------------- Quests (Tasks) ------------------------------- */
/** GET /Quests/me — the signed-in user's quest board, grouped by category. */
export interface QuestsOverviewDto {
  oneTime: OneTimeQuestDto[];
  tiered: TieredQuestDto[];
  repeatable: RepeatableQuestDto[];
  tokens: number;
}
export interface OneTimeQuestDto {
  questId: Guid;
  title: string;
  description: string;
  icon: string;
  tokenReward: number;
  /** The quest was satisfied (a progress row exists). */
  completed: boolean;
  completedAt?: string | null;
  /** The reward has been released. completed && !claimed = claimable. */
  claimed: boolean;
  /** completed && !claimed → show the Claim button. */
  isClaimable: boolean;
}
export interface TierDto {
  threshold: number;
  tokenReward: number;
  /** The metric has crossed this threshold (a progress row exists). */
  reached: boolean;
  /** The reward for this reached tier has been released. reached && !claimed = pending/claimable. */
  claimed: boolean;
}
export interface TieredQuestDto {
  triggerType: string;
  title: string;
  description: string;
  icon: string;
  currentValue: number;
  nextThreshold?: number | null;
  /** At least one reached tier is still unclaimed → show the Claim button. */
  isClaimable: boolean;
  /** Token reward of the next tier a claim would release (0 when nothing is claimable). */
  nextClaimReward: number;
  tiers: TierDto[];
}
/** POST /Quests/tiered/{triggerType}/claim — claims the next tier and returns refreshed track state. */
export interface ClaimTierResultDto {
  rewardGranted: number;
  tokens: number;
  quest: TieredQuestDto;
}
/** POST /Quests/onetime/{questId}/claim — claims a one-time quest and returns its refreshed state. */
export interface ClaimOneTimeResultDto {
  rewardGranted: number;
  tokens: number;
  quest: OneTimeQuestDto;
}
/** GET /Quests/claimable — whether the user has anything to claim (navbar dot). */
export interface ClaimableStatusDto {
  hasClaimable: boolean;
}
export interface RepeatableQuestDto {
  questId: Guid;
  title: string;
  description: string;
  icon: string;
  tokenReward: number;
  cycleKey?: string | null;
  available: boolean;
  completedThisCycle: boolean;
}

/** GET /Users/me/in-progress-series — series with ≥1 episode watched but not all. */
export interface InProgressSeriesDto {
  seriesId: Guid;
  title: string;
  posterUrl?: string | null;
  currentSeasonNumber?: number | null;
  currentEpisodeNumber?: number | null;
  currentEpisodeTitle?: string | null;
  episodesWatched: number;
  totalEpisodes: number;
  nextEpisodeId?: Guid | null;
  nextSeasonNumber?: number | null;
  nextEpisodeNumber?: number | null;
  nextEpisodeTitle?: string | null;
}
/** GET /Users/me/completed — a fully-completed film or series (paginated, scope-filtered). */
export interface CompletedItemDto {
  contentType: 'Film' | 'Series';
  contentId: Guid;
  title: string;
  posterUrl?: string | null;
  completedAt: IsoDate;
  imdbRating?: number | null;
  userRating?: number | null;
}
export type CompletedContentType = 'Film' | 'Series';
export type CompletedSort = 'recent' | 'title' | 'imdb' | 'userRating';

/* --------------------------- Store / Inventory --------------------------- */
export interface GetStoreItemDto {
  id: Guid;
  name: string;
  description?: string | null;
  iconUrl?: string | null;
  price: number;
  type: StoreItemType;
  isActive: boolean;
  isLimited: boolean;
  availableFrom?: IsoDate | null;
  availableUntil?: IsoDate | null;
  /** Granted by subscription (Pro Plus frame), not purchasable with tokens. */
  isSubscriptionExclusive: boolean;
  rarity: Rarity;
}
export interface CreateStoreItemDto {
  name: string;
  description?: string | null;
  iconUrl?: string | null;
  price: number;
  type: StoreItemType;
  isLimited: boolean;
  availableFrom?: IsoDate | null;
  availableUntil?: IsoDate | null;
  rarity: Rarity;
}
export interface UpdateStoreItemDto {
  name?: string | null;
  description?: string | null;
  iconUrl?: string | null;
  price?: number | null;
  isActive?: boolean | null;
  isLimited?: boolean | null;
  availableFrom?: IsoDate | null;
  availableUntil?: IsoDate | null;
  rarity?: Rarity | null;
}
export interface GetUserInventoryDto {
  id: Guid;
  storeItemId: Guid;
  storeItemName: string;
  storeItemType: StoreItemType;
  purchasedAt: IsoDate;
  isEquipped: boolean;
}
/** IDOR-safe: NO userId. */
export interface PurchaseItemDto {
  storeItemId: Guid;
}
/** IDOR-safe: NO userId. */
export interface EquipItemDto {
  userInventoryId: Guid;
}

/* --------------------------- Weekly movie vote --------------------------- */
export interface GetWeeklyMovieResultDto {
  id: Guid;
  weekStartDate: IsoDate;
  winnerFilmId: Guid;
  winnerFilmTitle: string;
  totalVotes: number;
}
export interface GetWeeklyCandidateDto {
  filmId: Guid;
  title: string;
  posterUrl?: string | null;
  imdbRating?: number | null;
  reelRating: number;
  watchedAt: IsoDate;
}
/** IDOR-safe: NO userId. */
export interface CreateWeeklyMovieVoteDto {
  filmId: Guid;
}
export interface GetWeeklyMovieVoteDto {
  id: Guid;
  userId: Guid;
  filmId: Guid;
  filmTitle: string;
  weekStartDate: IsoDate;
}

/* ----------------------------- Reviews ----------------------------- */
export interface GetReviewDto {
  id: Guid;
  userId: Guid;
  username: string;
  profilePictureUrl?: string | null;
  filmId?: Guid | null;
  filmTitle?: string | null;
  seriesId?: Guid | null;
  seriesTitle?: string | null;
  posterUrl?: string | null;
  rating?: number | null;
  comment?: string | null;
  createdAt: IsoDate;
  equippedTextColorName?: string | null;
}
export interface CreateReviewDto {
  filmId?: Guid | null;
  seriesId?: Guid | null;
  rating?: number | null;
  comment?: string | null;
}

/* ----------------------------- Watchlist ----------------------------- */
export interface GetFilmWatchlistDto {
  filmId: Guid;
  title: string;
  posterUrl?: string | null;
  imdbRating?: number | null;
  addedAt: IsoDate;
}
export interface GetSeriesWatchlistDto {
  seriesId: Guid;
  title: string;
  posterUrl?: string | null;
  imdbRating?: number | null;
  addedAt: IsoDate;
}

/* --------------------------- Custom lists --------------------------- */

export interface UserListSummaryDto {
  id: Guid;
  name: string;
  coverImageUrl?: string | null;
  itemCount: number;
  /** Film/series ids in the list — used to show "already added" checkmarks. */
  contentIds: Guid[];
}
export interface UserListItemDto {
  id: Guid;
  contentType: 'film' | 'series';
  contentId: Guid;
  title: string;
  posterUrl?: string | null;
  imdbRating?: number | null;
  sortOrder: number;
}
export interface UserListDetailDto {
  id: Guid;
  name: string;
  description?: string | null;
  coverImageUrl?: string | null;
  ownerUserId: Guid;
  ownerUsername: string;
  createdAt: IsoDate;
  items: UserListItemDto[];
}
export interface CreateUserListDto {
  name: string;
  description?: string | null;
}
export interface UpdateUserListDto {
  name: string;
  description?: string | null;
  coverImageUrl?: string | null;
}
export interface AddListItemDto {
  filmId?: Guid | null;
  seriesId?: Guid | null;
}

/* ------------------------------ Groups ------------------------------ */
export interface GetGroupDto {
  id: Guid;
  name: string;
  description?: string | null;
  avatarUrl?: string | null;
  visibility: GroupVisibility;
  ownerId: Guid;
  ownerUsername: string;
  memberCount: number;
  /** The viewer's role in this group, or null if not a member. */
  myRole?: GroupMemberRole | null;
  isMember: boolean;
  /** Start of the viewer's active ban (detail view only). */
  myBannedAt?: IsoDate | null;
  /** End of the viewer's active ban (detail view only). */
  myBanUntil?: IsoDate | null;
  createdAt: IsoDate;
}
export interface CreateGroupDto {
  name: string;
  description?: string | null;
  avatarUrl?: string | null;
  visibility: GroupVisibility;
}
export interface UpdateGroupDto {
  name?: string | null;
  description?: string | null;
  avatarUrl?: string | null;
  visibility?: GroupVisibility | null;
}
export interface GetGroupMemberDto {
  id: Guid;
  groupId: Guid;
  userId: Guid;
  username: string;
  profilePictureUrl?: string | null;
  role: GroupMemberRole;
  /** False for group Owner/Mod and site Admin/Mod — such users can't be banned. */
  isBannable: boolean;
  joinedAt: IsoDate;
  subscriptionTier: SubscriptionTier;
}
export interface UpdateGroupMemberRoleDto {
  newRole: GroupMemberRole;
}
export interface GroupInviteDto {
  code: string;
}
export interface GetGroupMessageDto {
  id: Guid;
  groupId: Guid;
  senderId: Guid;
  senderUsername: string;
  senderAvatarUrl?: string | null;
  content?: string | null;
  imageUrl?: string | null;
  videoUrl?: string | null;
  isDeleted: boolean;
  /** Who deleted the message (set when isDeleted). */
  deletedByUsername?: string | null;
  createdAt: IsoDate;
  /** Reply preview — denormalized server-side (not stored). Null when not a reply. */
  replyToMessageId?: Guid | null;
  replyToSenderUsername?: string | null;
  replyToExcerpt?: string | null;
  /** True when the quoted original was deleted — render a placeholder instead of the excerpt. */
  replyToIsDeleted?: boolean;
}
export interface SendGroupMessageDto {
  content?: string | null;
  imageUrl?: string | null;
  videoUrl?: string | null;
  replyToMessageId?: Guid | null;
}

/* -------------------------- Group moderation -------------------------- */

export interface CreateGroupReportDto {
  targetUserId: Guid;
  /** Attach when reporting a specific message (null for a general report). */
  targetMessageId?: Guid | null;
  reason: string;
}
export interface GetGroupReportDto {
  id: Guid;
  groupId: Guid;
  reporterId: Guid;
  reporterUsername: string;
  targetUserId: Guid;
  targetUsername: string;
  targetAvatarUrl?: string | null;
  targetMessageId?: Guid | null;
  /** Actual text of the reported message, for reviewer context (null if none/deleted). */
  targetMessageContent?: string | null;
  targetMessageIsDeleted: boolean;
  reason: string;
  status: GroupReportStatus;
  targetWarningCount: number;
  /** False for group Owner/Mod and site Admin/Mod — such users can't be banned. */
  targetIsBannable: boolean;
  createdAt: IsoDate;
}
/** Issue a warning; optionally resolves the originating report. */
export interface IssueWarningDto {
  targetUserId: Guid;
  reason: string;
  reportId?: Guid | null;
}
export interface GetGroupWarningDto {
  userId: Guid;
  username: string;
  profilePictureUrl?: string | null;
  warningCount: number;
  lastWarnedAt?: IsoDate | null;
  isCurrentlyBanned: boolean;
  /** False for group Owner/Mod and site Admin/Mod — such users can't be banned. */
  isBannable: boolean;
}
/** Issue a ban. durationMinutes is required (> 0). */
export interface IssueBanDto {
  targetUserId: Guid;
  durationMinutes: number;
  reason?: string | null;
  reportId?: Guid | null;
}
export interface GetGroupBanDto {
  id: Guid;
  groupId: Guid;
  userId: Guid;
  username: string;
  profilePictureUrl?: string | null;
  reason?: string | null;
  bannedByUserId: Guid;
  bannedByUsername: string;
  bannedAt: IsoDate;
  /** Client computes remaining time from this. */
  bannedUntil: IsoDate;
  createdAt: IsoDate;
}

/* --------------------------- Notifications --------------------------- */
export interface GetNotificationDto {
  id: Guid;
  type: NotificationType;
  title: string;
  message: string;
  actionUrl?: string | null;
  relatedEntityId?: Guid | null;
  isRead: boolean;
  readAt?: IsoDate | null;
  createdAt: IsoDate;
}
export interface UnreadCountResponse {
  count: number;
}

/* ------------------------------ Search ------------------------------ */
export interface FilmSearchItemDto {
  id: Guid;
  title: string;
  posterUrl?: string | null;
  releaseDate: string;
}
export interface SeriesSearchItemDto {
  id: Guid;
  title: string;
  posterUrl?: string | null;
}
export interface UserSearchItemDto {
  id: Guid;
  username: string;
  profilePictureUrl?: string | null;
}
export interface GroupSearchItemDto {
  id: Guid;
  name: string;
  iconUrl?: string | null;
  memberCount: number;
}
export interface ActorSearchItemDto {
  id: Guid;
  fullName: string;
  photoUrl?: string | null;
}
export interface SearchResultDto {
  films: FilmSearchItemDto[];
  series: SeriesSearchItemDto[];
  users: UserSearchItemDto[];
  groups: GroupSearchItemDto[];
  actors: ActorSearchItemDto[];
}

/* ----------------------------- Watch Together ----------------------------- */
// Synchronized "watch room": a group watching the same film/episode in lock-step.
// The playback-sync action verbs mirror the SignalR hub contract.
export type WatchRoomAction = 'play' | 'pause' | 'seek';

export interface CreateWatchRoomBody {
  name: string;
  filmId?: Guid | null;
  episodeId?: Guid | null;
  maxSeats: number;
}

export interface CreateWatchRoomResult {
  watchRoomId: Guid;
  roomCode: string;
}

export interface WatchRoomParticipantDto {
  userId: Guid;
  username: string;
  avatarUrl?: string | null;
  seatNumber: number;
  joinedAt: IsoDate;
}

/** Returned by the hub's JoinRoom: the caller's seat + current shared state + roster. */
export interface JoinWatchRoomResult {
  watchRoomId: Guid;
  roomCode: string;
  seatNumber: number;
  currentPlaybackPositionSeconds: number;
  isPlaying: boolean;
  self: WatchRoomParticipantDto;
  participants: WatchRoomParticipantDto[];
}

/** "Before joining" preview (REST). Exactly one of film/episode is set. */
export interface WatchRoomPreviewDto {
  watchRoomId: Guid;
  roomCode: string;
  name: string;
  isActive: boolean;
  maxSeats: number;
  occupiedSeats: number;
  film?: GetFilmDto | null;
  episode?: GetEpisodeDto | null;
}

/** Ephemeral in-room chat line (hub "ChatMessageReceived"). Never persisted server-side. */
export interface WatchRoomChatMessageDto {
  userId: Guid;
  username: string;
  avatarUrl?: string | null;
  message: string;
  sentAt: IsoDate;
}

/** Hub "PlaybackSynced": a peer drove playback. */
export interface WatchRoomPlaybackSyncDto {
  action: WatchRoomAction;
  positionSeconds: number;
  isPlaying: boolean;
  triggeredByUserId: Guid;
  triggeredByUsername: string;
}

/** Hub "UserLeft": which seat just freed up. */
export interface WatchRoomUserLeftDto {
  userId: Guid;
  seatNumber: number;
  roomDeactivated: boolean;
}
