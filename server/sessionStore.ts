import fs from 'node:fs';
import path from 'node:path';
import { createInitialSession } from '../src/shared/scoringEngine.ts';
import type { BriefSession } from '../src/shared/types.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'sessions.json');
const MAX_SESSIONS = 100;

interface StorePayload {
  sessions: Record<string, BriefSession>;
}

let cache: Record<string, BriefSession> | null = null;

function ensureLoaded(): Record<string, BriefSession> {
  if (cache) return cache;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as StorePayload;
      if (parsed && typeof parsed.sessions === 'object' && parsed.sessions !== null) {
        cache = parsed.sessions;
        return cache;
      }
    }
  } catch (err) {
    console.error('[sessionStore] Failed to load persisted sessions, starting clean:', err);
  }
  cache = {};
  return cache;
}

function flushToDisk(sessions: Record<string, BriefSession>): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const keys = Object.keys(sessions);
    if (keys.length > MAX_SESSIONS) {
      keys
        .sort((a, b) =>
          (sessions[a].updatedAt || '').localeCompare(sessions[b].updatedAt || '')
        )
        .slice(0, keys.length - MAX_SESSIONS)
        .forEach((oldKey) => {
          delete sessions[oldKey];
        });
    }
    const tempPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify({ sessions }, null, 2), 'utf8');
    fs.renameSync(tempPath, STORE_PATH);
  } catch (err) {
    console.error('[sessionStore] Failed to persist sessions to disk:', err);
  }
}

export function getSession(id: string): BriefSession | null {
  const store = ensureLoaded();
  return store[id] ?? null;
}

export function createSession(customId?: string): BriefSession {
  const store = ensureLoaded();
  const id =
    customId && /^[a-zA-Z0-9_-]{4,64}$/.test(customId)
      ? customId
      : `b4br_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const session = createInitialSession(id);
  store[id] = session;
  flushToDisk(store);
  return session;
}

export function saveSession(session: BriefSession): BriefSession {
  const store = ensureLoaded();
  const updated: BriefSession = {
    ...session,
    updatedAt: new Date().toISOString(),
  };
  store[updated.id] = updated;
  flushToDisk(store);
  return updated;
}

export function deleteSession(id: string): boolean {
  const store = ensureLoaded();
  if (!store[id]) return false;
  delete store[id];
  flushToDisk(store);
  return true;
}

export function listSessionSummaries(): Array<{
  id: string;
  originalRequest: string;
  completeness: number;
  isReadyForBrief: boolean;
  updatedAt: string;
}> {
  const store = ensureLoaded();
  return Object.values(store)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 20)
    .map((s) => ({
      id: s.id,
      originalRequest: s.originalRequest || 'New brief session',
      completeness: s.completeness,
      isReadyForBrief: s.isReadyForBrief,
      updatedAt: s.updatedAt,
    }));
}

export function countSessions(): number {
  const store = ensureLoaded();
  return Object.keys(store).length;
}
