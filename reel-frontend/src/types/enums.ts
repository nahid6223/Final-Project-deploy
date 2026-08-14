/**
 * Enums mirrored from the backend (Movie.Domain.Enums) with their exact integer
 * values — the API serializes these as numbers. Label maps drive UI display.
 */

export enum Gender {
  Male = 0,
  Female = 1,
}
export const GenderLabel: Record<Gender, string> = {
  [Gender.Male]: 'Male',
  [Gender.Female]: 'Female',
};

/** Reactions on a channel post (one per user per post). Mirrors the backend enum. */
export enum ReactionType {
  Like = 0,
  Dislike = 1,
  Love = 2,
  Laugh = 3,
  Wow = 4,
  Sad = 5,
}
/** Display metadata for the reaction picker/summary, in canonical order. */
export const REACTIONS: { type: ReactionType; emoji: string; label: string }[] = [
  { type: ReactionType.Like, emoji: '👍', label: 'Like' },
  { type: ReactionType.Dislike, emoji: '👎', label: 'Dislike' },
  { type: ReactionType.Love, emoji: '❤️', label: 'Love' },
  { type: ReactionType.Laugh, emoji: '😂', label: 'Laugh' },
  { type: ReactionType.Wow, emoji: '😮', label: 'Wow' },
  { type: ReactionType.Sad, emoji: '😢', label: 'Sad' },
];

export enum StoreItemType {
  ProfileFrame = 0,
  TextColor = 1,
  Emoji = 2,
  Accessory = 3,
  StreakFreeze = 4,
}
export const StoreItemTypeLabel: Record<StoreItemType, string> = {
  [StoreItemType.ProfileFrame]: 'Profile Frame',
  [StoreItemType.TextColor]: 'Text Color',
  [StoreItemType.Emoji]: 'Emoji',
  [StoreItemType.Accessory]: 'Accessory',
  [StoreItemType.StreakFreeze]: 'Streak Freeze',
};

export enum Rarity {
  Common = 0,
  Rare = 1,
  Epic = 2,
  Legendary = 3,
}
export const RarityLabel: Record<Rarity, string> = {
  [Rarity.Common]: 'Common',
  [Rarity.Rare]: 'Rare',
  [Rarity.Epic]: 'Epic',
  [Rarity.Legendary]: 'Legendary',
};

export enum NotificationType {
  StreakReminder = 0,
  StreakLost = 1,
  GroupPost = 2,
  GroupComment = 3,
  DuelResult = 4,
  WeeklyMovieResult = 5,
  CountryUnlocked = 6,
  System = 7,
  FollowRequest = 8,
  FollowAccepted = 9,
}

export enum MediaType {
  Image = 0,
  Video = 1,
}

export enum ChannelStatus {
  Pending = 0,
  Approved = 1,
  Rejected = 2,
}

export enum GroupMemberRole {
  Member = 0,
  Moderator = 1,
  Owner = 2,
}

export enum GroupVisibility {
  Public = 0,
  Private = 1,
}

export enum GroupReportStatus {
  Pending = 0,
  Resolved = 1,
  Dismissed = 2,
}
export const GroupMemberRoleLabel: Record<GroupMemberRole, string> = {
  [GroupMemberRole.Member]: 'Member',
  [GroupMemberRole.Moderator]: 'Moderator',
  [GroupMemberRole.Owner]: 'Owner',
};

/** Paid subscription tiers. Mirrors the backend enum. */
export enum SubscriptionTier {
  Standard = 0,
  Pro = 1,
  ProPlus = 2,
}

/** Short uppercase badge label for a paid tier, or null for Standard (no badge). */
export function tierBadgeLabel(tier: SubscriptionTier): string | null {
  if (tier === SubscriptionTier.Pro) return 'PRO';
  if (tier === SubscriptionTier.ProPlus) return 'PRO PLUS';
  return null;
}

/** Application (Identity) roles carried in the JWT. */
export type AppRole = 'Admin' | 'Moderator' | 'User';
