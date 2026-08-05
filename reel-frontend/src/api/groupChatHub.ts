import * as signalR from '@microsoft/signalr';
import { getToken } from './tokenStorage';

// Same-origin relative URL, proxied by the dev server (see vite.config.ts) — consistent with the
// /api REST proxy. Keeps SignalR first-party; resolves against the app origin in prod.
const hubUrl = '/hubs/group-chat';

/**
 * Build (not yet started) a group-chat SignalR connection. The chat view owns the
 * lifecycle: start → JoinGroup → register handlers → (unmount) LeaveGroup + stop.
 * Hub methods: JoinGroup, LeaveGroup, SendMessage, DeleteMessage, Typing.
 * Server events: ReceiveMessage, MessageDeleted, UserTyping.
 */
export function buildGroupChatConnection(): signalR.HubConnection {
  return new signalR.HubConnectionBuilder()
    .withUrl(hubUrl, { accessTokenFactory: () => getToken() ?? '' })
    .withAutomaticReconnect()
    .configureLogging(signalR.LogLevel.Warning)
    .build();
}
