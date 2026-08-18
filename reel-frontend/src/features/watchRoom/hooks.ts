import { useQuery } from '@tanstack/react-query';
import { watchRoomsService } from '@/api/services';

/** "Before joining" room preview (name, content summary, seat counts, isActive). */
export function useRoomPreview(roomCode: string | undefined) {
  return useQuery({
    queryKey: ['watch-room-preview', roomCode],
    queryFn: () => watchRoomsService.getRoomPreview(roomCode!),
    enabled: !!roomCode,
    // Seat counts drift as people come and go — keep it fresh on focus/mount.
    staleTime: 10_000,
    retry: false,
  });
}
