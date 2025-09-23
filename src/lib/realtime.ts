import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function getSocket(token?: string) {
  if (socket) return socket;
  const url = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000';
  socket = io(url, {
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
