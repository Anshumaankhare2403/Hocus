import type { ResumeMetadata } from '@autoapply/shared-types';

const DB_NAME = 'autoapply_pro_local';
const DB_VERSION = 1;
const RESUME_STORE = 'resumes';
const KV_STORE = 'kv';

export interface StoredLocalResume {
  id: string;
  metadata: ResumeMetadata;
  blob: Blob;
  updatedAt: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(RESUME_STORE)) {
        db.createObjectStore(RESUME_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(KV_STORE)) {
        db.createObjectStore(KV_STORE, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveResumeToIndexedDB(
  id: string,
  metadata: ResumeMetadata,
  blob: Blob
): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(RESUME_STORE, 'readwrite');
    tx.objectStore(RESUME_STORE).put({
      id,
      metadata,
      blob,
      updatedAt: new Date().toISOString(),
    } satisfies StoredLocalResume);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getResumeFromIndexedDB(
  id: string
): Promise<StoredLocalResume | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(RESUME_STORE, 'readonly');
    const req = tx.objectStore(RESUME_STORE).get(id);
    req.onsuccess = () => resolve(req.result as StoredLocalResume | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function listResumesFromIndexedDB(): Promise<StoredLocalResume[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(RESUME_STORE, 'readonly');
    const req = tx.objectStore(RESUME_STORE).getAll();
    req.onsuccess = () => resolve((req.result as StoredLocalResume[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteResumeFromIndexedDB(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(RESUME_STORE, 'readwrite');
    tx.objectStore(RESUME_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function setLocalKV<T>(key: string, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(KV_STORE, 'readwrite');
    tx.objectStore(KV_STORE).put({ key, value, updatedAt: new Date().toISOString() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getLocalKV<T>(key: string): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(KV_STORE, 'readonly');
    const req = tx.objectStore(KV_STORE).get(key);
    req.onsuccess = () =>
      resolve((req.result as { key: string; value: T } | undefined)?.value);
    req.onerror = () => reject(req.error);
  });
}
