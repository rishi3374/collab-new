// Lightweight client-side presence service (fallback when server presence is unavailable)
// Works across tabs on the same origin using BroadcastChannel + localStorage

import type { User } from '@/types';

const CHANNEL_PREFIX = 'ccn.presence.channel.'; // BroadcastChannel name per project
const STORAGE_PREFIX = 'ccn.presence.';        // localStorage key per project
const HEARTBEAT_INTERVAL = 4000;               // 4s
const STALE_AFTER = 15000;                     // 15s

function getClientId(): string {
  // Per-tab identity so each open tab counts as a separate presence participant
  let id = sessionStorage.getItem('ccn.clientId');
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem('ccn.clientId', id);
  }
  return id;
}

function colorForUser(uid: string) {
  let h = 0;
  for (let i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) % 360;
  return `hsl(${h} 90% 60%)`;
}

export type PresenceSnapshot = { users: User[]; count: number };

function readStore(projectId: string): Record<string, any> {
  const raw = localStorage.getItem(STORAGE_PREFIX + projectId);
  try { return raw ? JSON.parse(raw) : {}; } catch { return {}; }
}

function writeStore(projectId: string, data: Record<string, any>) {
  localStorage.setItem(STORAGE_PREFIX + projectId, JSON.stringify(data));
}

function prune(projectId: string) {
  const store = readStore(projectId);
  const now = Date.now();
  let changed = false;
  for (const [id, entry] of Object.entries<any>(store)) {
    if (!entry?.ts || now - entry.ts > STALE_AFTER) {
      delete store[id];
      changed = true;
    }
  }
  if (changed) writeStore(projectId, store);
}

function snapshot(projectId: string): PresenceSnapshot {
  prune(projectId);
  const store = readStore(projectId);
  const users: User[] = Object.entries<any>(store).map(([id, v]) => ({
    id,
    name: v.name || `User ${id.slice(0, 4)}`,
    email: v.email,
    avatar: v.avatar,
    color: v.color || colorForUser(id),
    status: v.status || 'active',
    lastSeen: new Date(v.ts || Date.now()).toLocaleTimeString(),
  }));
  return { users, count: users.length };
}

export type PresenceUnsubscribe = () => void;

export function joinProject(projectId: string, info?: Partial<User>) {
  const id = getClientId();
  const store = readStore(projectId);
  store[id] = {
    name: info?.name || store[id]?.name || `User ${id.slice(0, 4)}`,
    email: info?.email || store[id]?.email,
    avatar: info?.avatar || store[id]?.avatar,
    color: info?.color || store[id]?.color || colorForUser(id),
    status: 'active',
    ts: Date.now(),
  };
  writeStore(projectId, store);
  const ch = new BroadcastChannel(CHANNEL_PREFIX + projectId);
  ch.postMessage({ type: 'presence_update' });
  ch.close();
}

export function leaveProject(projectId: string) {
  const id = getClientId();
  const store = readStore(projectId);
  if (store[id]) {
    delete store[id];
    writeStore(projectId, store);
    const ch = new BroadcastChannel(CHANNEL_PREFIX + projectId);
    ch.postMessage({ type: 'presence_update' });
    ch.close();
  }
}

export function subscribe(projectId: string, cb: (snap: PresenceSnapshot) => void): PresenceUnsubscribe {
  const ch = new BroadcastChannel(CHANNEL_PREFIX + projectId);
  const handler = () => cb(snapshot(projectId));
  ch.onmessage = () => handler();
  // initial
  setTimeout(handler, 0);
  return () => ch.close();
}

export function startHeartbeat(projectId: string): () => void {
  const id = getClientId();
  const tick = () => {
    const store = readStore(projectId);
    if (!store[id]) return; // if user left, stop silently
    store[id].ts = Date.now();
    writeStore(projectId, store);
    const ch = new BroadcastChannel(CHANNEL_PREFIX + projectId);
    ch.postMessage({ type: 'presence_update' });
    ch.close();
  };
  const t = window.setInterval(tick, HEARTBEAT_INTERVAL);
  return () => window.clearInterval(t);
}

export function getSnapshot(projectId: string): PresenceSnapshot {
  return snapshot(projectId);
}
