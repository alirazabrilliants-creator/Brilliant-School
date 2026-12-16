import type { AppState, Campus, MonitorColumn, Settings, Teacher } from "./types";
import { DATA_VERSION } from "./types";
import { todayISO } from "./utils";

export const DEFAULT_RATING_OPTIONS = ["Excellent", "Good", "Average", "Poor"];

export const DEFAULT_SETTINGS: Settings = {
  schoolName: "Your School Name",
  subtitle: "Academic Excellence & Teacher Monitoring",
  reportTitle: "Daily Teacher Monitoring Register",
  headerNote: "Please fill this register daily with a blue/black pen.",
  footerNote: "Prepared by the Academic Monitoring Department.",
  rules: "Over-writing and erasing are not allowed.",
  address: "Update your school address in Settings",
  phone: "+00 000 0000000",
  whatsapp: "+00 000 0000000",
  email: "info@yourschool.edu",
  logo: "",
};

export const DEFAULT_CAMPUSES: Campus[] = [
  { id: "c-f", name: "F.C" },
  { id: "c-k", name: "K.C" },
  { id: "c-b", name: "B.C" },
  { id: "c-g", name: "G.C" },
];

const CAMPUS_ID: Record<string, string> = {
  "F.C": "c-f",
  "K.C": "c-k",
  "B.C": "c-b",
  "G.C": "c-g",
};

const TEACHER_ROWS: [string, string, string][] = [
  ["PG", "F.C", "Miss Sehrish"],
  ["PG", "F.C", "Miss Meerab"],
  ["PG", "F.C", "Miss Misbah"],
  ["PG", "K.C", "Miss Arooba"],
  ["PG", "K.C", "Miss Samreen"],
  ["Nur", "B.C", "Miss Rabia"],
  ["Nur", "B.C", "Miss Saba"],
  ["Nur", "G.C", "Miss Muqadas"],
  ["Nur", "F.C", "Miss Tayyaba"],
  ["Nur", "F.C", "Miss Saming"],
  ["Prep", "B.C", "Miss Ayesha"],
  ["Prep", "G.C", "Miss Mehak Ghazal"],
  ["Prep", "K.C", "Miss Mahnoor Ishaq"],
  ["One", "B.C", "Miss Nisha"],
  ["One", "B.C", "Miss Komal"],
  ["One", "G.C", "Miss Humaira"],
  ["One", "K.C", "Miss Mehak Gulzar"],
  ["One", "K.C", "Miss Muqadas Jahan"],
  ["One", "F.C", "Miss Tayyaba"],
  ["Two", "B.C", "Miss Saba Hafeez"],
  ["Two", "G.C", "Miss Tooba"],
  ["Two", "K.C", "Miss Khadija"],
  ["Three", "B.C", "Miss Arooj"],
  ["Three", "G.C", "Miss Muntaha"],
  ["Three", "G.C", "Miss Komal/Ayesha"],
  ["Three", "K.C", "Miss Zainab Jawad"],
  ["3rd-4th", "F.C", "Miss Muskan"],
  ["Four", "B.C", "Miss Saira"],
  ["Four", "B.C", "Miss Muqadas"],
  ["Four", "G.C", "Miss Sanam"],
  ["Four", "K.C", "Miss Rimsha"],
];

export const DEFAULT_TEACHERS: Teacher[] = TEACHER_ROWS.map(([cls, campus, name], i) => ({
  id: `t-${String(i + 1).padStart(2, "0")}`,
  className: cls,
  campusId: CAMPUS_ID[campus],
  name,
}));

const CHECK_LABELS = [
  "Reading Recognition",
  "Writing",
  "Home Work",
  "Diary Checking",
  "Teacher's Class Discipline",
  "Mess in the Class",
  "Class Engagement",
  "White Board Presentation",
  "Punctuation",
  "Uniform Checking",
  "Spoken English",
  "Teaching Methodology",
  "Last Lecture Class Response",
  "Teacher's Focus on Individual Students",
  "Fee Clearance Response",
  "SLO & Students' Writing",
];

export const DEFAULT_COLUMNS: MonitorColumn[] = [
  { id: "col-arrival", label: "Teacher's Arrival Time", type: "time" },
  ...CHECK_LABELS.map((label, i) => ({
    id: `col-${String(i + 1).padStart(2, "0")}`,
    label,
    type: "checkbox" as const,
  })),
  { id: "col-responsibility", label: "Responsibility Level", type: "rating", options: DEFAULT_RATING_OPTIONS },
  { id: "col-parents", label: "Parents Complain", type: "text" },
  { id: "col-students", label: "Students Complain", type: "text" },
  { id: "col-score", label: "Evaluation Score / Marks", type: "number", max: 100 },
  { id: "col-remarks", label: "Remarks", type: "text" },
];

export function createSeedState(): AppState {
  return {
    version: DATA_VERSION,
    selectedDate: todayISO(),
    campuses: DEFAULT_CAMPUSES.map((c) => ({ ...c })),
    teachers: DEFAULT_TEACHERS.map((t) => ({ ...t })),
    columns: DEFAULT_COLUMNS.map((c) => ({ ...c, options: c.options ? [...c.options] : undefined })),
    entries: {},
    settings: { ...DEFAULT_SETTINGS },
    updatedAt: new Date().toISOString(),
  };
}
