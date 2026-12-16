import type { AppState } from "./types";

/**
 * Persistence layer.
 * Primary store: IndexedDB (large capacity, handles logo images).
 * Fallback / mirror: localStorage (used when IndexedDB is unavailable or fails).
 */

const DB_NAME = "school_monitor_db";
const DB_VERSION = 1;
const STORE = "kv";
const STATE_KEY = "appState";
const LS_KEY = "school_monitor_state_v1";

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDB(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") {
        resolve(null);
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

async function idbGet(): Promise<AppState | null> {
  const db = await openDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(STATE_KEY);
      req.onsuccess = () => resolve((req.result as AppState) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(value: AppState): Promise<boolean> {
  const db = await openDB();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(value, STATE_KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

function lsGet(): AppState | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as AppState) : null;
  } catch {
    return null;
  }
}

function lsPut(value: AppState): boolean {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(value));
    return true;
  } catch {
    return false; // quota exceeded – IndexedDB remains the source of truth
  }
}

export type StorageMode = "indexeddb" | "localstorage" | "memory";

let mode: StorageMode = "memory";
export function getStorageMode(): StorageMode {
  return mode;
}

/** Loads the saved state. Prefers IndexedDB, falls back to localStorage. */
export async function loadPersistedState(): Promise<AppState | null> {
  // Ask the browser not to evict our data under storage pressure
  try {
    if (navigator.storage?.persist) void navigator.storage.persist();
  } catch {
    /* ignore */
  }
  const fromIDB = await idbGet();
  if (fromIDB) {
    mode = "indexeddb";
    return fromIDB;
  }
  const fromLS = lsGet();
  if (fromLS) {
    mode = "localstorage";
    return fromLS;
  }
  return null;
}

/** Saves state to both IndexedDB and localStorage mirror. */
export async function persistState(state: AppState): Promise<void> {
  const idbOk = await idbPut(state);
  const lsOk = lsPut(state);
  if (idbOk) mode = "indexeddb";
  else if (lsOk) mode = "localstorage";
  else mode = "memory";
}
