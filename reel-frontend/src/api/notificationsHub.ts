import * as signalR from '@microsoft/signalr';
import { getToken } from './tokenStorage';
import type { GetNotificationDto } from '@/types/api';

// The hub lives at the API origin (not under /api). Derive it from the axios baseURL.
const baseURL = import.meta.env.VITE_API_BASE_URL ?? 'https://localhost:7048/api';
const hubUrl = baseURL.replace(/\/api\/?$/, '') + '/hubs/notifications';

let connection: signalR.HubConnection | null = null;

/**
 * Start the notifications SignalR connection (idempotent). The backend hub is
 * [Authorize]-gated and reads the JWT from the `access_token` query string, which
 * `accessTokenFactory` supplies. `ReceiveNotification` fires for each live push.
 */
export async function startNotificationsHub(onNotification: (n: GetNotificationDto) => void): Promise<void> {
  if (connection) return;

  connection = new signalR.HubConnectionBuilder()
    .withUrl(hubUrl, { accessTokenFactory: () => getToken() ?? '' })
    .withAutomaticReconnect()
    .configureLogging(signalR.LogLevel.Warning)
    .build();

  connection.on('ReceiveNotification', (n: GetNotificationDto) => onNotification(n));

  try {
    await connection.start();
  } catch {
    // Non-fatal: the bell still works via fetch/refetch. Reset so a later mount can retry.
    connection = null;
  }
}

export async function stopNotificationsHub(): Promise<void> {
  if (!connection) return;
  const c = connection;
  connection = null;
  try {
    await c.stop();
  } catch {
    /* ignore */
  }
}
