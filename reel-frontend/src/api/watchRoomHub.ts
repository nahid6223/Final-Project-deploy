import * as signalR from '@microsoft/signalr';
import { getToken } from './tokenStorage';

// Same-origin relative URL, proxied by the dev server (see vite.config.ts) — consistent with the
// group-chat hub. Hubs auth by the access_token query param (not the cookie).
const hubUrl = '/hubs/watchroom';

/**
 * Build (not yet started) a Watch Together SignalR connection. The room page owns the
 * lifecycle: start → JoinRoom → register handlers → (unmount) LeaveRoom + stop.
 * Hub methods: JoinRoom, LeaveRoom, SyncPlayback, SendChatMessage.
 * Server events: UserJoined, UserLeft, PlaybackSynced, ChatMessageReceived.
 */
export function buildWatchRoomConnection(): signalR.HubConnection {
  return new signalR.HubConnectionBuilder()
    .withUrl(hubUrl, { accessTokenFactory: () => getToken() ?? '' })
    .withAutomaticReconnect()
    .configureLogging(signalR.LogLevel.Warning)
    .build();
}
