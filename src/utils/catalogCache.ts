import { SMMService, ServiceInsights } from '../types';

export interface CachedCatalogPayload {
  version: number;
  services: SMMService[];
  insights: ServiceInsights | null;
  savedAt: number;
}

const DB_NAME = 'chibiboost_catalog_db';
const STORE_NAME = 'catalog';
const RECORD_KEY = 'active_catalog_v1';

let memoryCatalog: CachedCatalogPayload | null = null;

function openCatalogDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function readCachedCatalog(): Promise<CachedCatalogPayload | null> {
  if (memoryCatalog) {
    return memoryCatalog;
  }
  const db = await openCatalogDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(RECORD_KEY);
      getReq.onsuccess = () => {
        const val = getReq.result as CachedCatalogPayload | undefined;
        if (val && typeof val.version === 'number' && Array.isArray(val.services)) {
          memoryCatalog = val;
          resolve(val);
        } else {
          resolve(null);
        }
      };
      getReq.onerror = () => resolve(null);
    } catch {
      resolve(null);
    } finally {
      try {
        db.close();
      } catch {
        // ignore close errors
      }
    }
  });
}

export async function writeCachedCatalog(payload: CachedCatalogPayload): Promise<void> {
  memoryCatalog = payload;
  const db = await openCatalogDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(payload, RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    } finally {
      try {
        db.close();
      } catch {
        // ignore
      }
    }
  });
}
