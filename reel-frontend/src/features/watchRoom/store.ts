import { create } from 'zustand';
import { generateId } from '@/utils/id';
import type {
  JoinWatchRoomResult,
  WatchRoomAction,
  WatchRoomChatMessageDto,
  WatchRoomParticipantDto,
} from '@/types/api';

/** A chat line plus a stable client id for React keys (server chat is ephemeral, no id). */
export interface ChatEntry extends WatchRoomChatMessageDto {
  id: string;
}

/** Content summary shown in the room (seeded from the REST preview). */
export interface RoomContent {
  kind: 'film' | 'episode';
  title: string;
  posterUrl?: string | null;
  videoUrl?: string | null;
  durationMinutes?: number | null;
}

/** A remote playback command to apply to the local player — the nonce makes repeated
 *  identical actions (e.g. two "pause"es) each trigger the apply effect. */
export interface RemoteAction {
  action: WatchRoomAction;
  positionSeconds: number;
  nonce: number;
}

interface WatchRoomState {
  roomCode: string | null;
  roomName: string | null;
  content: RoomContent | null;
  maxSeats: number;
  mySeatNumber: number | null;
  myUserId: string | null;

  participants: WatchRoomParticipantDto[];
  chatMessages: ChatEntry[];

  playbackPosition: number;
  isPlaying: boolean;

  /** True while an INCOMING PlaybackSynced is being applied to the local player, so the
   *  resulting play/pause/seek events don't echo back out as a fresh SyncPlayback (loop guard). */
  isSyncSuppressed: boolean;
  /** Latest remote command for the player to apply; nonce changes on every event. */
  remoteAction: RemoteAction | null;

  // --- actions ---
  setRoomMeta: (meta: { roomName: string; content: RoomContent; maxSeats: number }) => void;
  seedFromJoin: (res: JoinWatchRoomResult, myUserId: string | null) => void;
  addParticipant: (p: WatchRoomParticipantDto) => void;
  removeParticipantBySeat: (seatNumber: number) => void;
  addChatMessage: (m: WatchRoomChatMessageDto) => void;
  applyRemoteAction: (action: WatchRoomAction, positionSeconds: number, isPlaying: boolean) => void;
  setSyncSuppressed: (v: boolean) => void;
  setLocalPlayback: (positionSeconds: number, isPlaying: boolean) => void;
  reset: () => void;
}

const initial = {
  roomCode: null,
  roomName: null,
  content: null,
  maxSeats: 0,
  mySeatNumber: null,
  myUserId: null,
  participants: [] as WatchRoomParticipantDto[],
  chatMessages: [] as ChatEntry[],
  playbackPosition: 0,
  isPlaying: false,
  isSyncSuppressed: false,
  remoteAction: null as RemoteAction | null,
};

let nonceSeq = 0;

export const useWatchRoomStore = create<WatchRoomState>((set) => ({
  ...initial,

  setRoomMeta: ({ roomName, content, maxSeats }) => set({ roomName, content, maxSeats }),

  // maxSeats is NOT carried by the join result — it's seeded from the REST preview (setRoomMeta).
  seedFromJoin: (res, myUserId) =>
    set({
      roomCode: res.roomCode,
      mySeatNumber: res.seatNumber,
      myUserId,
      participants: res.participants,
      playbackPosition: res.currentPlaybackPositionSeconds,
      isPlaying: res.isPlaying,
    }),

  addParticipant: (p) =>
    set((s) => {
      // De-dupe by userId (a reconnect re-announces the same user), keep newest seat.
      const others = s.participants.filter((x) => x.userId !== p.userId);
      return { participants: [...others, p] };
    }),

  removeParticipantBySeat: (seatNumber) =>
    set((s) => ({ participants: s.participants.filter((p) => p.seatNumber !== seatNumber) })),

  addChatMessage: (m) =>
    set((s) => ({ chatMessages: [...s.chatMessages, { ...m, id: generateId() }] })),

  applyRemoteAction: (action, positionSeconds, isPlaying) =>
    set({
      isSyncSuppressed: true,
      playbackPosition: positionSeconds,
      isPlaying,
      remoteAction: { action, positionSeconds, nonce: ++nonceSeq },
    }),

  setSyncSuppressed: (v) => set({ isSyncSuppressed: v }),

  setLocalPlayback: (positionSeconds, isPlaying) => set({ playbackPosition: positionSeconds, isPlaying }),

  reset: () => set({ ...initial }),
}));
