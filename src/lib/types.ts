export type FieldType = "checkbox" | "time" | "number" | "text" | "rating";

/** Values stored for a checkbox / status-toggle column */
export type CheckValue = "" | "done" | "issue" | "nr";

export interface Campus {
  id: string;
  name: string;
}

export interface Teacher {
  id: string;
  className: string; // Class / Section (e.g. "PG", "Nur", "One")
  campusId: string;
  name: string;
}

export interface MonitorColumn {
  id: string;
  label: string;
  type: FieldType;
  /** Rating options (only for type "rating") */
  options?: string[];
  /** Maximum score (only for type "number", optional) */
  max?: number;
}

export interface Settings {
  schoolName: string;
  subtitle: string;
  reportTitle: string;
  headerNote: string;
  footerNote: string;
  rules: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  logo: string; // base64 data URL, "" when none
}

/** teacherId -> columnId -> raw value (string) */
export type DayRecord = Record<string, Record<string, string>>;

export interface AppState {
  version: number;
  selectedDate: string; // YYYY-MM-DD
  campuses: Campus[];
  teachers: Teacher[];
  columns: MonitorColumn[];
  /** YYYY-MM-DD -> DayRecord */
  entries: Record<string, DayRecord>;
  settings: Settings;
  updatedAt: string;
}

export const DATA_VERSION = 1;
