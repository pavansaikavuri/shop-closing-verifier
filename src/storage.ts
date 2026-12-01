import { DEFAULT_SHOP_CONFIG } from './defaults';
import type { ClosingSession, HistoryEntry, ShopConfig, ThemeMode } from './types';

const CONFIG_KEY = 'shop_closing_config_v1';
const SESSION_KEY = 'shop_closing_session_v1';
const HISTORY_KEY = 'shop_closing_history_v1';
const THEME_KEY = 'shop_closing_theme_v1';

const PHOTO_DB_NAME = 'shop_closing_photos_v1';
const PHOTO_STORE_NAME = 'photos';

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadConfig(): ShopConfig {
  const parsed = safeParse<ShopConfig | null>(localStorage.getItem(CONFIG_KEY), null);
  if (!parsed || !Array.isArray(parsed.sections) || !Array.isArray(parsed.items)) {
    return DEFAULT_SHOP_CONFIG;
  }
  return parsed;
}

export function saveConfig(config: ShopConfig): void {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

export function loadSession(): ClosingSession | null {
  const parsed = safeParse<ClosingSession | null>(localStorage.getItem(SESSION_KEY), null);
  if (!parsed || typeof parsed.dateKey !== 'string' || !parsed.items) {
    return null;
  }
  return parsed;
}

export function saveSession(session: ClosingSession): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function loadHistory(): HistoryEntry[] {
  const parsed = safeParse<HistoryEntry[] | null>(localStorage.getItem(HISTORY_KEY), null);
  return Array.isArray(parsed) ? parsed : [];
}

export function saveHistory(entries: HistoryEntry[]): void {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(entries));
}

export function loadTheme(): ThemeMode {
  const saved = localStorage.getItem(THEME_KEY);
  return saved === 'light' ? 'light' : 'dark';
}

export function saveTheme(theme: ThemeMode): void {
  localStorage.setItem(THEME_KEY, theme);
}

function openPhotoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(PHOTO_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PHOTO_STORE_NAME)) {
        db.createObjectStore(PHOTO_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withPhotoStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openPhotoDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(PHOTO_STORE_NAME, mode);
      const req = run(tx.objectStore(PHOTO_STORE_NAME));
      let result: T;
      req.onsuccess = () => {
        result = req.result;
      };
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error ?? req.error);
    });
  } finally {
    db.close();
  }
}

export async function savePhotoBlob(photoId: string, blob: Blob): Promise<void> {
  await withPhotoStore('readwrite', (store) => store.put(blob, photoId));
}

export async function loadPhotoBlob(photoId: string): Promise<Blob | null> {
  const result = await withPhotoStore<Blob | undefined>('readonly', (store) => store.get(photoId));
  return result ?? null;
}

export async function deletePhotoBlob(photoId: string): Promise<void> {
  await withPhotoStore('readwrite', (store) => store.delete(photoId));
}

export async function pruneOrphanedPhotoBlobs(referencedIds: Set<string>): Promise<void> {
  const allKeys = await withPhotoStore<IDBValidKey[]>('readonly', (store) => store.getAllKeys());
  for (const key of allKeys) {
    if (typeof key === 'string' && !referencedIds.has(key)) {
      await deletePhotoBlob(key).catch(() => undefined);
    }
  }
}
