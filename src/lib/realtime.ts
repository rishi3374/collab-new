import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function getSocket(token?: string) {
  if (socket) return socket;
  // Prefer same-origin connection by default. If VITE_BACKEND_URL is provided, use it.
  const explicit = import.meta.env.VITE_BACKEND_URL as string | undefined;
  socket = io(explicit, {
    transports: ['websocket'],
    autoConnect: true,
    withCredentials: true,
    auth: token ? { token } : {},
  });
  return socket;
}

export type CodeChangePayload = {
  projectId: string;
  fileId: string;
  changes: { content?: string };
};

export type CursorUpdatePayload = {
  projectId: string;
  fileId: string;
  cursor: { position: number; selectionStart?: number; selectionEnd?: number };
};
