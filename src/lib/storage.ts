import { doc, getDoc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import type { AppState } from "./types";
import { DATA_VERSION } from "./types";

/**
 * Persistence layer backed by Firebase Firestore.
 * Stores the full application state (including date-wise `entries`) in Firestore
 * and supports real-time synchronization across devices via `onSnapshot`.
 */

const FIRESTORE_COLLECTION = "monitoringApp";
const FIRESTORE_DOC_ID = "brilliantSchoolState";

export type StorageMode = "firestore" | "memory";

let mode: StorageMode = "memory";

export function getStorageMode(): StorageMode {
  return mode;
}

function getStateDocRef() {
  return doc(db, FIRESTORE_COLLECTION, FIRESTORE_DOC_ID);
}

/** Firestore rejects `undefined` values inside nested objects or arrays. */
function sanitizeForFirestore<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        cleaned[k] = sanitizeForFirestore(v);
      }
    }
    return cleaned as T;
  }
  return value;
}

/** Loads the saved state once from Firestore. */
export async function loadPersistedState(): Promise<AppState | null> {
  try {
    const snap = await getDoc(getStateDocRef());
    if (!snap.exists()) {
      return null;
    }
    mode = "firestore";
    return snap.data() as AppState;
  } catch (err) {
    console.error("Failed to load state from Firestore:", err);
    return null;
  }
}

/** Saves the complete state (with all date-wise entries) to Firestore. */
export async function persistState(state: AppState): Promise<void> {
  try {
    const payload = sanitizeForFirestore({
      ...state,
      version: DATA_VERSION,
      updatedAt: state.updatedAt || new Date().toISOString(),
    });
    await setDoc(getStateDocRef(), payload, { merge: false });
    mode = "firestore";
  } catch (err) {
    console.error("Failed to persist state to Firestore:", err);
  }
}

/** Subscribes to live Firestore document updates across devices. */
export function subscribeRemoteState(
  onData: (remoteState: AppState) => void,
  onError?: (err: unknown) => void,
): () => void {
  return onSnapshot(
    getStateDocRef(),
    (snap) => {
      if (snap.exists()) {
        mode = "firestore";
        onData(snap.data() as AppState);
      }
    },
    (err) => {
      console.error("Firestore real-time subscription error:", err);
      onError?.(err);
    },
  );
}
