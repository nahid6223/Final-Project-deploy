import * as signalR from '@microsoft/signalr';
import { getToken } from './tokenStorage';

const baseURL = import.meta.env.VITE_API_BASE_URL ?? 'https://localhost:7048/api';
const hubUrl = baseURL.replace(/\/api\/?$/, '') + '/hubs/group-chat';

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
