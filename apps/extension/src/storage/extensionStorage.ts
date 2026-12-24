import type { ExtensionBundle, ResumeMetadata, ResumeMimeType } from '@autoapply/shared-types';

export type ExtensionLaunchMode = 'floating-button' | 'auto-fill' | 'popup-only';

export interface ExtensionSettings {
  enabled: boolean;
  launchMode: ExtensionLaunchMode;
  apiBaseUrl: string;
  dashboardUrl: string;
  confidenceThreshold: number;
  autoSelectResume: boolean;
  highlightFields: boolean;
  localOnlyMode: boolean;
}

export interface StoredExtensionUser {
  id: string;
  email: string;
  name: string;
}

export interface ExtensionState {
  extensionToken: string | null;
  user: StoredExtensionUser | null;
  settings: ExtensionSettings;
  bundle: ExtensionBundle;
  selectedResumeId: string | null;
  lastSyncedAt: string | null;
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  enabled: true,
  launchMode: 'floating-button',
  apiBaseUrl: 'http://localhost:4000',
  dashboardUrl: 'http://localhost:5173',
  confidenceThreshold: 0.65,
  autoSelectResume: true,
  highlightFields: true,
  localOnlyMode: false,
};

export const DEFAULT_BUNDLE: ExtensionBundle = {
  profile: null,
  education: [],
  experience: [],
  skills: [],
  resumes: [],
};

const STORAGE_KEY = 'autoapply_ext_state';

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
}

export async function getExtensionState(): Promise<ExtensionState> {
  let raw: Partial<ExtensionState> | undefined;

  if (hasChromeStorage()) {
    const result = await chrome.storage.local.get(STORAGE_KEY);
    raw = result[STORAGE_KEY] as Partial<ExtensionState> | undefined;
  } else {
    const text = localStorage.getItem(STORAGE_KEY);
    raw = text ? (JSON.parse(text) as Partial<ExtensionState>) : undefined;
  }

  return {
    extensionToken: raw?.extensionToken ?? null,
    user: raw?.user ?? null,
    settings: { ...DEFAULT_SETTINGS, ...(raw?.settings || {}) },
    bundle: { ...DEFAULT_BUNDLE, ...(raw?.bundle || {}) },
    selectedResumeId: raw?.selectedResumeId ?? null,
    lastSyncedAt: raw?.lastSyncedAt ?? null,
  };
}

export async function updateExtensionState(
  updater: Partial<ExtensionState> | ((prev: ExtensionState) => ExtensionState)
): Promise<ExtensionState> {
  const prev = await getExtensionState();
  const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };

  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [STORAGE_KEY]: next });
  } else {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }
  return next;
}

// IndexedDB inside Extension for local & cached resume files
const IDB_NAME = 'autoapply_extension_db';
const IDB_VERSION = 1;
const STORE_RESUMES = 'resumes';

export interface ExtensionCachedResume {
  id: string;
  filename: string;
  mimeType: ResumeMimeType;
  bytesBase64: string;
  metadata?: ResumeMetadata;
  updatedAt: string;
}

function openExtensionDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_RESUMES)) {
        db.createObjectStore(STORE_RESUMES, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveExtensionResumeFile(entry: ExtensionCachedResume): Promise<void> {
  const db = await openExtensionDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_RESUMES, 'readwrite');
    tx.objectStore(STORE_RESUMES).put(entry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getExtensionResumeFile(
  id: string
): Promise<ExtensionCachedResume | undefined> {
  const db = await openExtensionDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_RESUMES, 'readonly');
    const req = tx.objectStore(STORE_RESUMES).get(id);
    req.onsuccess = () => resolve(req.result as ExtensionCachedResume | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function listExtensionLocalResumes(): Promise<ExtensionCachedResume[]> {
  const db = await openExtensionDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_RESUMES, 'readonly');
    const req = tx.objectStore(STORE_RESUMES).getAll();
    req.onsuccess = () => resolve((req.result as ExtensionCachedResume[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}
