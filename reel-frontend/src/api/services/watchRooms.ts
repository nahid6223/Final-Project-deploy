import api from '../axiosConfig';
import type { CreateWatchRoomResult, WatchRoomPreviewDto, Guid } from '@/types/api';

/**
 * Non-realtime Watch Together operations. The live room (join/leave/playback/chat) runs over
 * the SignalR hub — see `@/api/watchRoomHub` + the `useWatchRoomConnection` hook.
 */
export const watchRoomsService = {
  // IDOR-safe: the owner is derived server-side from the JWT — never sent.
  createRoom: (name: string, filmId: Guid | undefined, episodeId: Guid | undefined, maxSeats: number) =>
    api
      .post<CreateWatchRoomResult>('/WatchRooms', {
        name,
        filmId: filmId ?? null,
        episodeId: episodeId ?? null,
        maxSeats,
      })
      .then((r) => r.data),

  // "Before joining" preview — does not consume a seat.
  getRoomPreview: (roomCode: string) =>
    api.get<WatchRoomPreviewDto>(`/WatchRooms/${roomCode}`).then((r) => r.data),
};
