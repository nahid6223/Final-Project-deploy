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

export enum ReactionType {
  Like = 0,
  Love = 1,
  Haha = 2,
  Wow = 3,
  Sad = 4,
  Angry = 5,
}
export const ReactionEmoji: Record<ReactionType, string> = {
  [ReactionType.Like]: '👍',
  [ReactionType.Love]: '❤️',
  [ReactionType.Haha]: '😂',
  [ReactionType.Wow]: '😮',
  [ReactionType.Sad]: '😢',
  [ReactionType.Angry]: '😡',
};
export const ReactionLabel: Record<ReactionType, string> = {
  [ReactionType.Like]: 'Like',
  [ReactionType.Love]: 'Love',
  [ReactionType.Haha]: 'Haha',
  [ReactionType.Wow]: 'Wow',
  [ReactionType.Sad]: 'Sad',
  [ReactionType.Angry]: 'Angry',
};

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

export enum NotificationType {
  StreakReminder = 0,
  StreakLost = 1,
  GroupPost = 2,
  GroupComment = 3,
  DuelResult = 4,
  WeeklyMovieResult = 5,
  CountryUnlocked = 6,
  System = 7,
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
export const GroupMemberRoleLabel: Record<GroupMemberRole, string> = {
  [GroupMemberRole.Member]: 'Member',
  [GroupMemberRole.Moderator]: 'Moderator',
  [GroupMemberRole.Owner]: 'Owner',
};

/** Application (Identity) roles carried in the JWT. */
export type AppRole = 'Admin' | 'Moderator' | 'User';
