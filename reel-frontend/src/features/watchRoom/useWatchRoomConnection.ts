import { useCallback, useEffect, useRef, useState } from 'react';
import type { HubConnection } from '@microsoft/signalr';
import { buildWatchRoomConnection } from '@/api/watchRoomHub';
import { authActions } from '@/store/authStore';
import { toast } from '@/store/uiStore';
import type {
  JoinWatchRoomResult,
  WatchRoomAction,
  WatchRoomChatMessageDto,
  WatchRoomParticipantDto,
  WatchRoomPlaybackSyncDto,
  WatchRoomUserLeftDto,
} from '@/types/api';
import { useWatchRoomStore } from './store';

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

/** Human phrasing for the "{user} …" toast when a peer drives playback. */
function actionVerb(action: WatchRoomAction): string {
  return action === 'play' ? 'resumed' : action === 'pause' ? 'paused' : 'jumped the video';
}

/**
 * Owns the Watch Together SignalR connection for one room: starts it, joins, wires the
 * server events into the Zustand store, and cleans up (LeaveRoom + stop) on unmount.
 *
 * @param roomCode  the room to join
 * @param onJoinFailed  called when the initial join is rejected (room full / inactive / gone)
 */
export function useWatchRoomConnection(roomCode: string, onJoinFailed?: (message: string) => void) {
  const connRef = useRef<HubConnection | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const onJoinFailedRef = useRef(onJoinFailed);
  onJoinFailedRef.current = onJoinFailed;

  useEffect(() => {
    const conn = buildWatchRoomConnection();
    connRef.current = conn;
    let active = true;

    const store = useWatchRoomStore.getState;

    conn.on('UserJoined', (p: WatchRoomParticipantDto) => store().addParticipant(p));
    conn.on('UserLeft', (e: WatchRoomUserLeftDto) => store().removeParticipantBySeat(e.seatNumber));
    conn.on('PlaybackSynced', (s: WatchRoomPlaybackSyncDto) => {
      store().applyRemoteAction(s.action, s.positionSeconds, s.isPlaying);
      toast.info(`${s.triggeredByUsername} ${actionVerb(s.action)}`);
    });
    conn.on('ChatMessageReceived', (m: WatchRoomChatMessageDto) => store().addChatMessage(m));

    conn.onreconnecting(() => active && setConnectionState('reconnecting'));
    conn.onreconnected(() => {
      if (!active) return;
      setConnectionState('connected');
      // Re-take a seat after a reconnect (the server reassigns), and re-seed shared state.
      conn
        .invoke<JoinWatchRoomResult>('JoinRoom', roomCode)
        .then((res) => active && store().seedFromJoin(res, authActions.getUserId()))
        .catch(() => {});
    });
    conn.onclose(() => active && setConnectionState('disconnected'));

    conn
      .start()
      .then(() => {
        if (!active) return undefined;
        setConnectionState('connected');
        return conn.invoke<JoinWatchRoomResult>('JoinRoom', roomCode);
      })
      .then((res) => {
        if (active && res) store().seedFromJoin(res, authActions.getUserId());
      })
      .catch((err: unknown) => {
        if (!active) return;
        setConnectionState('disconnected');
        const message = err instanceof Error ? err.message : 'Could not join the room.';
        onJoinFailedRef.current?.(message);
      });

    return () => {
      active = false;
      // Best-effort graceful leave, then tear the socket down.
      conn.invoke('LeaveRoom', roomCode).catch(() => {});
      conn.stop().catch(() => {});
      connRef.current = null;
    };
  }, [roomCode]);

  const joinRoom = useCallback(() => {
    const conn = connRef.current;
    if (!conn) return;
    conn
      .invoke<JoinWatchRoomResult>('JoinRoom', roomCode)
      .then((res) => useWatchRoomStore.getState().seedFromJoin(res, authActions.getUserId()))
      .catch(() => {});
  }, [roomCode]);

  const leaveRoom = useCallback(() => {
    connRef.current?.invoke('LeaveRoom', roomCode).catch(() => {});
  }, [roomCode]);

  const syncPlayback = useCallback(
    (action: WatchRoomAction, positionSeconds: number) => {
      const conn = connRef.current;
      if (!conn || conn.state !== 'Connected') return;
      // Never relay a change that originated from an incoming PlaybackSynced (echo guard).
      if (useWatchRoomStore.getState().isSyncSuppressed) return;
      conn.invoke('SyncPlayback', roomCode, action, positionSeconds).catch(() => {});
    },
    [roomCode],
  );

  const sendChatMessage = useCallback(
    (message: string) => {
      const conn = connRef.current;
      if (!conn || conn.state !== 'Connected') return Promise.resolve();
      return conn.invoke('SendChatMessage', roomCode, message).catch((e: unknown) => {
        toast.error(e instanceof Error ? e.message : 'Could not send message.');
      });
    },
    [roomCode],
  );

  return { connectionState, joinRoom, leaveRoom, syncPlayback, sendChatMessage };
}
