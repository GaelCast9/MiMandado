import { apiRequest } from '../config/api.js';
import { loadQueue, saveQueue, saveSnapshot } from './db.js';

/**
 * Compacta operaciones redundantes en la cola offline para minimizar trafico y evitar conflictos.
 */
export function compactOperations(queue, incomingOp) {
  const next = [...queue];

  if (incomingOp.type === 'UPSERT_LIST') {
    const idx = next.findIndex(
      (op) => op.type === 'UPSERT_LIST' && op.client_id === incomingOp.client_id
    );
    if (idx >= 0) {
      next[idx] = incomingOp;
      return next;
    }
  }

  if (incomingOp.type === 'DELETE_LIST') {
    const filtered = next.filter(
      (op) =>
        !(
          (op.type === 'UPSERT_LIST' && op.client_id === incomingOp.client_id) ||
          (op.type === 'UPSERT_ITEM' && op.list_client_id === incomingOp.client_id) ||
          (op.type === 'CLEAR_PURCHASED' && op.list_client_id === incomingOp.client_id)
        )
    );
    filtered.push(incomingOp);
    return filtered;
  }

  if (incomingOp.type === 'UPSERT_ITEM') {
    const idx = next.findIndex(
      (op) => op.type === 'UPSERT_ITEM' && op.client_id === incomingOp.client_id
    );
    if (idx >= 0) {
      next[idx] = incomingOp;
      return next;
    }
  }

  if (incomingOp.type === 'DELETE_ITEM') {
    const filtered = next.filter(
      (op) => !(op.type === 'UPSERT_ITEM' && op.client_id === incomingOp.client_id)
    );
    filtered.push(incomingOp);
    return filtered;
  }

  next.push(incomingOp);
  return next;
}

export async function enqueueOperation(userId, operation) {
  const current = await loadQueue(userId);
  const updated = compactOperations(current, operation);
  await saveQueue(userId, updated);
  return updated;
}

export async function flushSyncQueue(userId) {
  const pending = await loadQueue(userId);
  if (pending.length === 0) {
    const res = await apiRequest('/api/lists/bootstrap');
    await saveSnapshot(userId, res.data);
    return { snapshot: res.data, applied: 0, remaining: 0 };
  }

  const res = await apiRequest('/api/lists/sync', {
    method: 'POST',
    body: { operations: pending },
  });

  // Limpia solo las operaciones enviadas (preserva cualquiera agregada mientras sincronizaba)
  const latestQueue = await loadQueue(userId);
  const remaining = latestQueue.slice(pending.length);
  await saveQueue(userId, remaining);

  const snapshot = {
    lists: res.data.lists,
    items: res.data.items,
    categories: res.data.categories,
    catalog: res.data.catalog,
    syncedAt: res.data.syncedAt,
  };
  await saveSnapshot(userId, snapshot);

  return {
    snapshot,
    applied: res.data.applied,
    remaining: remaining.length,
  };
}
