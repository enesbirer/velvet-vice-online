import { io, Socket } from 'socket.io-client';
import { ClientToServerEvents, ServerToClientEvents } from '@velvet-vice/shared';

export type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const SESSION_KEY = 'velvet_vice_session_v1';

export interface StoredSession {
  playerId: string;
  reconnectToken: string;
  roomCode: string;
}

export function saveSession(session: StoredSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_KEY);
    } else {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage errors
  }
}

export function loadSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.playerId && parsed.reconnectToken && parsed.roomCode) {
      return parsed as StoredSession;
    }
    return null;
  } catch {
    return null;
  }
}

const rawServerUrl = (import.meta.env.VITE_SERVER_URL as string | undefined)?.trim();
const serverUrl = rawServerUrl ? rawServerUrl.replace(/\/+$/, '') : undefined;

if (
  typeof window !== 'undefined' &&
  !serverUrl &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1'
) {
  console.warn(
    '[Velvet Vice] VITE_SERVER_URL is not set. Falling back to current origin for Socket.IO:',
    window.location.origin,
  );
}

let singletonSocket: TypedSocket | null = null;

export function getSocket(): TypedSocket {
  if (!singletonSocket) {
    singletonSocket = io(serverUrl || window.location.origin, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      withCredentials: true,
    });
  }
  return singletonSocket;
}
