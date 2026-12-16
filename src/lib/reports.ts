import type { AppState, Campus, MonitorColumn, Teacher } from "./types";
import { CHECK_SYMBOL, displayValue, scoreOfColumn } from "./utils";

export interface Filters {
  campusId: string; // "" = all
  className: string; // "" = all
  search: string;
}

export function applyTeacherFilters(teachers: Teacher[], f: Filters): Teacher[] {
  const q = f.search.trim().toLowerCase();
  return teachers.filter(
    (t) =>
      (!f.campusId || t.campusId === f.campusId) &&
      (!f.className || t.className === f.className) &&
      (!q || t.name.toLowerCase().includes(q)),
  );
}

export function campusName(state: AppState, id: string): string {
  return state.campuses.find((c) => c.id === id)?.name ?? "—";
}

export function campusOf(state: AppState, id: string): Campus | undefined {
  return state.campuses.find((c) => c.id === id);
}

export function distinctClasses(teachers: Teacher[]): string[] {
  const seen: string[] = [];
  for (const t of teachers) if (!seen.includes(t.className)) seen.push(t.className);
  return seen;
}

/** Register rows for CSV/Excel: header + one row per teacher */
export function registerRows(state: AppState, date: string, teachers: Teacher[] = state.teachers): string[][] {
  const day = state.entries[date] ?? {};
  const header = ["No.", "Class / Section", "Campus", "Teacher Name", ...state.columns.map((c) => c.label)];
  const rows: string[][] = [header];
  teachers.forEach((t) => {
    const globalNo = state.teachers.findIndex((x) => x.id === t.id) + 1;
    const row = day[t.id] ?? {};
    rows.push([
      String(globalNo),
      t.className,
      campusName(state, t.campusId),
      t.name,
      ...state.columns.map((c) => displayValue(c, row[c.id])),
    ]);
  });
  return rows;
}

/** Long-format history: one line per teacher per date per column with a value */
export function historyRows(state: AppState): string[][] {
  const rows: string[][] = [["Date", "No.", "Class / Section", "Campus", "Teacher Name", "Monitoring Column", "Type", "Value"]];
  const dates = Object.keys(state.entries).sort();
  for (const date of dates) {
    const day = state.entries[date];
    for (const t of state.teachers) {
      const row = day[t.id];
      if (!row) continue;
      const no = state.teachers.findIndex((x) => x.id === t.id) + 1;
      for (const col of state.columns) {
        const v = row[col.id];
        if (v === undefined || v === "") continue;
        rows.push([date, String(no), t.className, campusName(state, t.campusId), t.name, col.label, col.type, displayValue(col, v)]);
      }
    }
  }
  return rows;
}

export interface MonthStat {
  teacher: Teacher;
  no: number;
  days: number;
  done: number;
  issue: number;
  nr: number;
  avgScore: number | null;
  compliance: number | null; // done / (done + issue) %
}

/** Monthly summary for one teacher list (YYYY-MM month key) */
export function monthlyStats(state: AppState, ym: string, teachers: Teacher[]): MonthStat[] {
  const dates = Object.keys(state.entries).filter((d) => d.startsWith(ym + "-"));
  const checkCols = state.columns.filter((c) => c.type === "checkbox");
  const numCols = state.columns.filter((c) => c.type === "number");

  return teachers.map((teacher) => {
    let days = 0;
    let done = 0;
    let issue = 0;
    let nr = 0;
    const scores: number[] = [];
    for (const d of dates) {
      const row = state.entries[d]?.[teacher.id];
      if (!row) continue;
      const hasAny = Object.values(row).some((v) => v !== undefined && v !== "");
      if (hasAny) days++;
      for (const c of checkCols) {
        const v = row[c.id];
        if (v === "done") done++;
        else if (v === "issue") issue++;
        else if (v === "nr") nr++;
      }
      for (const c of numCols) {
        const s = scoreOfColumn(c, row[c.id]);
        if (s !== null) scores.push(s);
      }
    }
    const avgScore = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
    const denom = done + issue;
    return {
      teacher,
      no: state.teachers.findIndex((x) => x.id === teacher.id) + 1,
      days,
      done,
      issue,
      nr,
      avgScore,
      compliance: denom ? (done / denom) * 100 : null,
    };
  });
}

export function monthlyRows(state: AppState, ym: string, teachers: Teacher[]): string[][] {
  const header = ["No.", "Class / Section", "Campus", "Teacher Name", "Days Monitored", "Done (✓)", "Issues (✗)", "N/R", "Avg Score", "Compliance %"];
  const stats = monthlyStats(state, ym, teachers);
  return [
    header,
    ...stats.map((s) => [
      String(s.no),
      s.teacher.className,
      campusName(state, s.teacher.campusId),
      s.teacher.name,
      String(s.days),
      String(s.done),
      String(s.issue),
      String(s.nr),
      s.avgScore === null ? "" : s.avgScore.toFixed(1),
      s.compliance === null ? "" : s.compliance.toFixed(0) + "%",
    ]),
  ];
}

export const SYMBOLS = CHECK_SYMBOL;

export function columnTypeLabel(col: MonitorColumn): string {
  switch (col.type) {
    case "checkbox":
      return "Checkbox / Status";
    case "time":
      return "Time Picker";
    case "number":
      return "Number / Score";
    case "text":
      return "Text / Note";
    case "rating":
      return "Rating / Grade";
  }
}
