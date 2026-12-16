import { useSyncExternalStore } from "react";
import { createSeedState } from "./seed";
import { loadPersistedState, persistState } from "./storage";
import type { AppState, DayRecord, FieldType, MonitorColumn, Settings, Teacher, Campus } from "./types";
import { DATA_VERSION } from "./types";
import { uid, todayISO } from "./utils";

/* ------------------------------------------------------------------ */
/*  In-memory reactive store backed by IndexedDB / localStorage        */
/* ------------------------------------------------------------------ */

let state: AppState = createSeedState();
let ready = false;
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let lastSavedAt: string | null = null;
let saving = false;

export type SaveStatus = "idle" | "saving" | "saved";
let saveStatus: SaveStatus = "idle";
const statusListeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function setSaveStatus(s: SaveStatus) {
  saveStatus = s;
  statusListeners.forEach((l) => l());
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  setSaveStatus("saving");
  saveTimer = setTimeout(async () => {
    saveTimer = null;
    if (saving) {
      scheduleSave();
      return;
    }
    saving = true;
    try {
      await persistState(state);
      lastSavedAt = new Date().toISOString();
      setSaveStatus("saved");
    } finally {
      saving = false;
    }
  }, 250);
}

function commit(next: AppState) {
  state = { ...next, updatedAt: new Date().toISOString() };
  emit();
  if (ready) scheduleSave();
}

export function getState(): AppState {
  return state;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function subscribeStatus(cb: () => void) {
  statusListeners.add(cb);
  return () => statusListeners.delete(cb);
}

/** Subscribes a component to the whole application state */
export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getState, getState);
}

export function useSaveStatus(): { status: SaveStatus; lastSavedAt: string | null } {
  const status = useSyncExternalStore(
    subscribeStatus,
    () => saveStatus,
    () => saveStatus,
  );
  return { status, lastSavedAt };
}

export function useReady(): boolean {
  return useSyncExternalStore(subscribe, () => ready, () => ready);
}

/* ------------------------------------------------------------------ */
/*  Initialisation                                                     */
/* ------------------------------------------------------------------ */

function sanitize(raw: Partial<AppState>): AppState {
  const seed = createSeedState();
  return {
    ...seed,
    ...raw,
    version: DATA_VERSION,
    selectedDate: todayISO(),
    campuses: Array.isArray(raw.campuses) ? raw.campuses : seed.campuses,
    teachers: Array.isArray(raw.teachers) ? raw.teachers : seed.teachers,
    columns: Array.isArray(raw.columns) ? raw.columns : seed.columns,
    entries: raw.entries && typeof raw.entries === "object" ? raw.entries : {},
    settings: { ...seed.settings, ...(raw.settings ?? {}) },
  };
}

let initPromise: Promise<void> | null = null;

export function initStore(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      try {
        const saved = await loadPersistedState();
        state = saved ? sanitize(saved) : createSeedState();
      } catch {
        state = createSeedState();
      }
      ready = true;
      emit();
      // Persist immediately (first launch seeds the database)
      scheduleSave();
    })();
  }
  return initPromise;
}

/** Writes any pending change right away (used when the page is hidden/closed) */
export function flushSave() {
  if (!saveTimer) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  void persistState(state).then(() => {
    lastSavedAt = new Date().toISOString();
    setSaveStatus("saved");
  });
}

/* ------------------------------------------------------------------ */
/*  Actions                                                            */
/* ------------------------------------------------------------------ */

export function setSelectedDate(date: string) {
  commit({ ...state, selectedDate: date });
}

export function setEntry(date: string, teacherId: string, columnId: string, value: string) {
  const entries = { ...state.entries };
  const day: DayRecord = { ...(entries[date] ?? {}) };
  const row = { ...(day[teacherId] ?? {}) };
  if (value === "" || value === undefined) delete row[columnId];
  else row[columnId] = value;
  if (Object.keys(row).length === 0) delete day[teacherId];
  else day[teacherId] = row;
  if (Object.keys(day).length === 0) delete entries[date];
  else entries[date] = day;
  commit({ ...state, entries });
}

/* ----- Teachers ----- */

export function addTeacher(data: Omit<Teacher, "id">) {
  const t: Teacher = { ...data, id: uid("t") };
  commit({ ...state, teachers: [...state.teachers, t] });
}

export function updateTeacher(id: string, patch: Partial<Omit<Teacher, "id">>) {
  commit({
    ...state,
    teachers: state.teachers.map((t) => (t.id === id ? { ...t, ...patch } : t)),
  });
}

export function deleteTeacher(id: string) {
  const entries: AppState["entries"] = {};
  for (const [date, day] of Object.entries(state.entries)) {
    if (day[id]) {
      const { [id]: _removed, ...rest } = day;
      if (Object.keys(rest).length) entries[date] = rest;
    } else {
      entries[date] = day;
    }
  }
  commit({ ...state, teachers: state.teachers.filter((t) => t.id !== id), entries });
}

function moveItem<T extends { id: string }>(list: T[], id: string, dir: -1 | 1): T[] {
  const i = list.findIndex((x) => x.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return list;
  const copy = [...list];
  [copy[i], copy[j]] = [copy[j], copy[i]];
  return copy;
}

export function moveTeacher(id: string, dir: -1 | 1) {
  commit({ ...state, teachers: moveItem(state.teachers, id, dir) });
}

/** Sets the position of a teacher (drag-and-drop reorder) */
export function reorderTeacher(fromId: string, toId: string) {
  if (fromId === toId) return;
  const list = [...state.teachers];
  const from = list.findIndex((t) => t.id === fromId);
  const to = list.findIndex((t) => t.id === toId);
  if (from < 0 || to < 0) return;
  const [item] = list.splice(from, 1);
  list.splice(to, 0, item);
  commit({ ...state, teachers: list });
}

/* ----- Campuses ----- */

export function campusUsage(campusId: string): number {
  return state.teachers.filter((t) => t.campusId === campusId).length;
}

export function addCampus(name: string): boolean {
  const clean = name.trim();
  if (!clean) return false;
  if (state.campuses.some((c) => c.name.toLowerCase() === clean.toLowerCase())) return false;
  const c: Campus = { id: uid("c"), name: clean };
  commit({ ...state, campuses: [...state.campuses, c] });
  return true;
}

export function renameCampus(id: string, name: string) {
  const clean = name.trim();
  if (!clean) return;
  commit({
    ...state,
    campuses: state.campuses.map((c) => (c.id === id ? { ...c, name: clean } : c)),
  });
}

/** Returns an error message, or null on success */
export function deleteCampus(id: string): string | null {
  const count = campusUsage(id);
  if (count > 0) return `This campus is assigned to ${count} teacher(s). Reassign them first.`;
  commit({ ...state, campuses: state.campuses.filter((c) => c.id !== id) });
  return null;
}

export function moveCampus(id: string, dir: -1 | 1) {
  commit({ ...state, campuses: moveItem(state.campuses, id, dir) });
}

/* ----- Monitoring columns ----- */

export interface ColumnInput {
  label: string;
  type: FieldType;
  options?: string[];
  max?: number;
}

export function addColumn(input: ColumnInput) {
  const col: MonitorColumn = {
    id: uid("col"),
    label: input.label.trim(),
    type: input.type,
    options: input.type === "rating" ? input.options : undefined,
    max: input.type === "number" ? input.max : undefined,
  };
  commit({ ...state, columns: [...state.columns, col] });
}

export function updateColumn(id: string, input: ColumnInput) {
  commit({
    ...state,
    columns: state.columns.map((c) =>
      c.id === id
        ? {
            ...c,
            label: input.label.trim(),
            type: input.type,
            options: input.type === "rating" ? input.options : undefined,
            max: input.type === "number" ? input.max : undefined,
          }
        : c,
    ),
  });
}

export function deleteColumn(id: string) {
  const entries: AppState["entries"] = {};
  for (const [date, day] of Object.entries(state.entries)) {
    const newDay: DayRecord = {};
    for (const [tid, row] of Object.entries(day)) {
      const { [id]: _removed, ...rest } = row;
      if (Object.keys(rest).length) newDay[tid] = rest;
    }
    if (Object.keys(newDay).length) entries[date] = newDay;
  }
  commit({ ...state, columns: state.columns.filter((c) => c.id !== id), entries });
}

export function moveColumn(id: string, dir: -1 | 1) {
  commit({ ...state, columns: moveItem(state.columns, id, dir) });
}

export function reorderColumn(fromId: string, toId: string) {
  if (fromId === toId) return;
  const list = [...state.columns];
  const from = list.findIndex((c) => c.id === fromId);
  const to = list.findIndex((c) => c.id === toId);
  if (from < 0 || to < 0) return;
  const [item] = list.splice(from, 1);
  list.splice(to, 0, item);
  commit({ ...state, columns: list });
}

/* ----- Settings ----- */

export function updateSettings(patch: Partial<Settings>) {
  commit({ ...state, settings: { ...state.settings, ...patch } });
}

/* ----- Backup / restore ----- */

export function exportBackup(): string {
  return JSON.stringify(
    { app: "school-teacher-monitoring", exportedAt: new Date().toISOString(), data: state },
    null,
    2,
  );
}

/** Imports a backup. Throws on invalid files. */
export function importBackup(text: string) {
  const parsed = JSON.parse(text);
  const data: Partial<AppState> = parsed?.data ?? parsed;
  if (!data || !Array.isArray(data.teachers) || !Array.isArray(data.campuses) || !Array.isArray(data.columns)) {
    throw new Error("This file is not a valid backup of the monitoring system.");
  }
  commit(sanitize(data));
}

export function resetToDefaults() {
  const seed = createSeedState();
  commit({ ...seed, selectedDate: state.selectedDate });
}
