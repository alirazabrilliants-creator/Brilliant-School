import type { AppState, CheckValue, DayRecord, MonitorColumn } from "./types";

/* ---------- IDs & formatting ---------- */

export function uid(prefix = "id"): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Local calendar date as YYYY-MM-DD */
export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d + n);
  return toISODate(date);
}

export function formatLongDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function formatShortDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: "2-digit", month: "short" });
}

export function formatMonth(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

export function nowHHMM(): string {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/* ---------- Check-box value helpers ---------- */

export const CHECK_CYCLE: CheckValue[] = ["", "done", "issue", "nr"];

export function nextCheck(v: string): CheckValue {
  const i = CHECK_CYCLE.indexOf(v as CheckValue);
  return CHECK_CYCLE[(i + 1) % CHECK_CYCLE.length];
}

export const CHECK_SYMBOL: Record<string, string> = {
  done: "✓",
  issue: "✗",
  nr: "N/R",
};

export const CHECK_TITLE: Record<string, string> = {
  "": "Blank – click to mark",
  done: "Done (✓)",
  issue: "Issue / Cross (✗)",
  nr: "Not Required (N/R)",
};

/* ---------- Register computations ---------- */

export function dayRecordFor(state: AppState, date: string): DayRecord {
  return state.entries[date] ?? {};
}

/** True when a teacher has at least one non-empty value on the given date */
export function isMonitored(record: DayRecord, teacherId: string): boolean {
  const row = record[teacherId];
  if (!row) return false;
  return Object.values(row).some((v) => v !== undefined && v !== "");
}

export function scoreOfColumn(col: MonitorColumn, raw: string | undefined): number | null {
  if (raw === undefined || raw === "" || col.type !== "number") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

/* ---------- Clock / internet time sync ---------- */

/**
 * Computes the offset between device clock and the server's clock using the HTTP Date
 * header of a same-origin request. Returns null when unavailable (e.g. file:// or offline).
 */
export async function fetchServerTimeOffset(): Promise<number | null> {
  try {
    const url = `${window.location.origin}${window.location.pathname}`;
    if (!/^https?:/.test(window.location.protocol)) return null;
    const t0 = Date.now();
    const res = await fetch(url, { method: "HEAD", cache: "no-store" });
    const t1 = Date.now();
    const header = res.headers.get("date");
    if (!header) return null;
    const serverMs = Date.parse(header);
    if (Number.isNaN(serverMs)) return null;
    const localMid = (t0 + t1) / 2;
    return serverMs - localMid;
  } catch {
    return null;
  }
}

/* ---------- File helpers ---------- */

export function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCSV(rows: unknown[][]): string {
  // BOM so Excel detects UTF-8 (✓ ✗ symbols, names)
  return "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
}

export function displayValue(col: MonitorColumn, raw: string | undefined): string {
  if (raw === undefined || raw === "") return "";
  if (col.type === "checkbox") return CHECK_SYMBOL[raw] ?? raw;
  return raw;
}

/** Excel-compatible workbook (HTML table with Excel MIME type) */
export function toExcelHTML(title: string, rows: unknown[][]): string {
  const esc = (s: unknown) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  const body = rows
    .map((r, i) => {
      const tag = i === 0 ? "th" : "td";
      return `<tr>${r.map((c) => `<${tag}>${esc(c)}</${tag}>`).join("")}</tr>`;
    })
    .join("");
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="UTF-8"><meta name="ProgId" content="Excel.Sheet"><title>${esc(title)}</title>
<style>table{border-collapse:collapse}td,th{border:1px solid #000;padding:4px;font-family:Arial;font-size:11pt}th{background:#e5e7eb;font-weight:bold}</style></head>
<body><table>${body}</table></body></html>`;
}

/** Resizes an uploaded image to max dimension and returns a base64 data URL */
export function resizeImageToDataURL(file: File, maxSize = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please choose an image file (PNG, JPG, SVG, WEBP)."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not load the image."));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not supported."));
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const keepAlpha = file.type === "image/png" || file.type === "image/svg+xml" || file.type === "image/webp";
        resolve(canvas.toDataURL(keepAlpha ? "image/png" : "image/jpeg", 0.92));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
