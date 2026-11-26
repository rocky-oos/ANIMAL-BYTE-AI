import type { SyncMutation, SyncStatus } from '../../shared/types';
import { api } from './api';

const QUEUE_PREFIX = 'animal_byte_sync_queue_';
const LAST_SYNC_PREFIX = 'animal_byte_last_sync_';

function storageKey(userId: string): string {
  return `${QUEUE_PREFIX}${userId}`;
}

function lastSyncKey(userId: string): string {
  return `${LAST_SYNC_PREFIX}${userId}`;
}

export function loadPendingMutations(userId: string): SyncMutation[] {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SyncMutation[]) : [];
  } catch {
    return [];
  }
}

export function savePendingMutations(userId: string, queue: SyncMutation[]): void {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(queue));
  } catch {
    // Ignore storage quota errors
  }
}

export function getLastSyncTimestamp(userId: string): string | null {
  try {
    return localStorage.getItem(lastSyncKey(userId));
  } catch {
    return null;
  }
}

export function setLastSyncTimestamp(userId: string, iso: string): void {
  try {
    localStorage.setItem(lastSyncKey(userId), iso);
  } catch {
    // Ignore
  }
}

export function enqueueOfflineMutation(
  userId: string,
  mutation: Omit<SyncMutation, 'mutationId' | 'clientUpdatedAt' | 'originDevice'>
): SyncMutation[] {
  const queue = loadPendingMutations(userId);
  // Coalesce repeated upserts for the same entity ID so the offline queue stays compact
  const filtered = queue.filter((m) => !(m.entity === mutation.entity && m.id === mutation.id));
  const nextItem: SyncMutation = {
    ...mutation,
    mutationId: `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    clientUpdatedAt: new Date().toISOString(),
    originDevice: 'web',
  };
  const updated = [...filtered, nextItem];
  savePendingMutations(userId, updated);
  return updated;
}

export async function runCloudSync(userId: string): Promise<{
  status: SyncStatus;
  pendingCount: number;
  lastSyncedAt: string | null;
  conflicts: Array<{ id: string; entity: string; reason: string; serverUpdatedAt: string }>;
  errorMessage?: string;
}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const q = loadPendingMutations(userId);
    return {
      status: 'offline',
      pendingCount: q.length,
      lastSyncedAt: getLastSyncTimestamp(userId),
      conflicts: [],
    };
  }

  const queue = loadPendingMutations(userId);
  try {
    let conflicts: Array<{ id: string; entity: string; reason: string; serverUpdatedAt: string }> = [];
    if (queue.length > 0) {
      const pushRes = await api.syncPush(queue);
      conflicts = pushRes.conflicts ?? [];
      savePendingMutations(userId, []);
    }

    const pullRes = await api.syncPull(getLastSyncTimestamp(userId) ?? undefined);
    setLastSyncTimestamp(userId, pullRes.serverTimestamp);

    return {
      status: conflicts.length > 0 ? 'sync_error' : 'synced',
      pendingCount: 0,
      lastSyncedAt: pullRes.serverTimestamp,
      conflicts,
      errorMessage:
        conflicts.length > 0 ? `${conflicts.length} conflict(s) detected; cloud holds newer edits.` : undefined,
    };
  } catch (err) {
    const remaining = loadPendingMutations(userId);
    const offline = typeof navigator !== 'undefined' && !navigator.onLine;
    return {
      status: offline ? 'offline' : remaining.length > 0 ? 'sync_error' : 'sync_error',
      pendingCount: remaining.length,
      lastSyncedAt: getLastSyncTimestamp(userId),
      conflicts: [],
      errorMessage: err instanceof Error ? err.message : 'Sync failed.',
    };
  }
}
