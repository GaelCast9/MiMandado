const DB_NAME = 'mimandado_offline_db';
const DB_VERSION = 1;
const STORE_SNAPSHOTS = 'snapshots';
const STORE_QUEUES = 'queues';

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
        db.createObjectStore(STORE_SNAPSHOTS, { keyPath: 'userKey' });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUES)) {
        db.createObjectStore(STORE_QUEUES, { keyPath: 'userKey' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function runTx(storeName, mode, callback) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = callback(store);
    tx.oncomplete = () => {
      db.close();
      resolve(req?.result);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export function makeUserKey(userId) {
  return `user_${userId}`;
}

export async function loadSnapshot(userId) {
  try {
    const record = await runTx(STORE_SNAPSHOTS, 'readonly', (store) =>
      store.get(makeUserKey(userId))
    );
    return record?.data || null;
  } catch {
    return null;
  }
}

export async function saveSnapshot(userId, data) {
  await runTx(STORE_SNAPSHOTS, 'readwrite', (store) =>
    store.put({
      userKey: makeUserKey(userId),
      updatedAt: new Date().toISOString(),
      data,
    })
  );
}

export async function loadQueue(userId) {
  try {
    const record = await runTx(STORE_QUEUES, 'readonly', (store) =>
      store.get(makeUserKey(userId))
    );
    return Array.isArray(record?.operations) ? record.operations : [];
  } catch {
    return [];
  }
}

export async function saveQueue(userId, operations) {
  await runTx(STORE_QUEUES, 'readwrite', (store) =>
    store.put({
      userKey: makeUserKey(userId),
      updatedAt: new Date().toISOString(),
      operations,
    })
  );
}

export async function clearUserOfflineData(userId) {
  await runTx(STORE_SNAPSHOTS, 'readwrite', (store) => store.delete(makeUserKey(userId)));
  await runTx(STORE_QUEUES, 'readwrite', (store) => store.delete(makeUserKey(userId)));
}
