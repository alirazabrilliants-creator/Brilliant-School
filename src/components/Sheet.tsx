import { useMemo, type ReactNode } from "react";
import { useAppState } from "../lib/store";
import { applyTeacherFilters, monthlyStats } from "../lib/reports";
import type { AppState, MonitorColumn, Teacher } from "../lib/types";
import { CHECK_SYMBOL, formatLongDate, formatMonth } from "../lib/utils";

export type SheetMode = "blank" | "daily" | "monthly";

interface SheetProps {
  mode: SheetMode;
  date: string; // YYYY-MM-DD (daily / blank)
  ym: string; // YYYY-MM (monthly)
  campusId: string; // "" = all campuses
}

/* Relative widths – the table is laid out with fixed proportions so it always fits A4 landscape */
const W_LEFT = { no: 0.7, cls: 1.5, campus: 1.25, name: 4.3 };

function colWeight(c: MonitorColumn): number {
  switch (c.type) {
    case "checkbox":
      return 1;
    case "time":
      return 1.75;
    case "number":
      return 1.6;
    case "text":
      return c.label.toLowerCase().includes("remark") ? 3.2 : 2.7;
    case "rating":
      return 2.3;
  }
}

function ratingHint(c: MonitorColumn): string {
  const opts = c.options && c.options.length ? c.options : ["Excellent", "Good", "Average", "Poor"];
  return opts.map((o) => o[0].toUpperCase()).join(" / ");
}

/* ---------- Shared header / footer (repeats on every printed page) ---------- */

function SheetHeaderBlock({
  state,
  right,
  title,
}: {
  state: AppState;
  right: ReactNode;
  title: string;
  columnsCount?: number;
}) {
  const s = state.settings;
  return (
    <div className="px-1 pt-1">
      <div className="flex items-center gap-3 border-b-[2px] border-black pb-1.5">
        <div className="flex h-[52px] w-[52px] shrink-0 items-center justify-center">
          {s.logo ? (
            <img src={s.logo} alt="School logo" className="max-h-[52px] max-w-[52px] object-contain" />
          ) : (
            <div className="flex h-[48px] w-[48px] items-center justify-center rounded-md border border-black text-[6pt] font-bold">LOGO</div>
          )}
        </div>
        <div className="min-w-0 flex-1 text-center">
          <div className="sh-title leading-tight">{s.schoolName}</div>
          {s.subtitle && <div className="text-[8pt] font-semibold">{s.subtitle}</div>}
          <div className="mt-0.5 text-[9.5pt] font-bold uppercase tracking-wide">{title}</div>
        </div>
        <div className="w-[190px] shrink-0 text-right text-[7.5pt] leading-snug">{right}</div>
      </div>
      <div className="flex items-center justify-between gap-2 py-1 text-[7.5pt]">
        <span className="font-bold uppercase">Register Rules: {s.rules}</span>
        <span className="italic">{s.headerNote}</span>
      </div>
    </div>
  );
}

function SheetFooterBlock({ state }: { state: AppState }) {
  const s = state.settings;
  return (
    <div className="sh-footer border-t-[2px] border-black px-1 pb-0.5 pt-1 text-[7pt] leading-snug">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-0.5">
        <div className="min-w-0 flex-1">
          <span className="font-bold">Contact Us: </span>
          <span>Address: {s.address}</span>
        </div>
        <div className="shrink-0 whitespace-nowrap">
          <span>Phone: {s.phone}</span>
          <span className="mx-2">|</span>
          <span>WhatsApp: {s.whatsapp}</span>
          <span className="mx-2">|</span>
          <span>Email: {s.email}</span>
        </div>
      </div>
      {s.footerNote && <div className="mt-0.5 text-center italic">{s.footerNote}</div>}
    </div>
  );
}

/* ---------- Daily / blank register ---------- */

function RegisterSheet({ state, mode, date, campusId }: { state: AppState; mode: "blank" | "daily"; date: string; campusId: string }) {
  const teachers = useMemo(() => applyTeacherFilters(state.teachers, { campusId, className: "", search: "" }), [state.teachers, campusId]);
  const columns = state.columns;
  const day = state.entries[date] ?? {};
  const campusLabel = campusId ? state.campuses.find((c) => c.id === campusId)?.name ?? "" : "All Campuses";
  const blank = mode === "blank";

  const totalWeight = W_LEFT.no + W_LEFT.cls + W_LEFT.campus + W_LEFT.name + columns.reduce((a, c) => a + colWeight(c), 0);
  const pct = (w: number) => `${((w / totalWeight) * 100).toFixed(3)}%`;
  const colCount = 4 + columns.length;

  const rowHeight = blank ? 19 : 18;

  const doneTotals = columns.map((c) => {
    if (c.type !== "checkbox") return null;
    let done = 0;
    for (const t of teachers) if (day[t.id]?.[c.id] === "done") done++;
    return done;
  });

  return (
    <div className="sheet">
      <table>
        <colgroup>
          <col style={{ width: pct(W_LEFT.no) }} />
          <col style={{ width: pct(W_LEFT.cls) }} />
          <col style={{ width: pct(W_LEFT.campus) }} />
          <col style={{ width: pct(W_LEFT.name) }} />
          {columns.map((c) => (
            <col key={c.id} style={{ width: pct(colWeight(c)) }} />
          ))}
        </colgroup>

        <thead>
          <tr>
            <th colSpan={colCount} className="bn !p-0 text-left font-normal">
              <SheetHeaderBlock
                state={state}
                title={blank ? `${state.settings.reportTitle} — Blank Sheet` : state.settings.reportTitle}
                columnsCount={columns.length}
                right={
                  <>
                    <div>
                      <b>Date:</b>{" "}
                      {blank ? <span className="inline-block w-[110px] border-b border-black">&nbsp;</span> : formatLongDate(date)}
                    </div>
                    <div>
                      <b>Campus:</b> {campusLabel || "All Campuses"}
                    </div>
                    <div>
                      <b>Teachers:</b> {teachers.length}
                      {!blank && (
                        <>
                          {" "}
                          · <b>Monitored:</b> {teachers.filter((t) => Object.keys(day[t.id] ?? {}).length > 0).length}
                        </>
                      )}
                    </div>
                  </>
                }
              />
            </th>
          </tr>
          <tr>
            <th style={{ width: pct(W_LEFT.no) }}>No.</th>
            <th style={{ width: pct(W_LEFT.cls) }}>Class / Section</th>
            <th style={{ width: pct(W_LEFT.campus) }}>Campus</th>
            <th style={{ width: pct(W_LEFT.name) }} className="!text-left">Teacher Name</th>
            {columns.map((c) => (
              <th key={c.id}>
                <div>{c.label}</div>
                {c.type === "rating" && <div className="mt-0.5 text-[5.5pt] font-normal">({ratingHint(c)})</div>}
                {c.type === "checkbox" && <div className="mt-0.5 text-[5.5pt] font-normal">✓ · ✗ · N/R</div>}
              </th>
            ))}
          </tr>
        </thead>

        <tfoot>
          <tr>
            <td colSpan={colCount} className="bn !p-0">
              <SheetFooterBlock state={state} />
            </td>
          </tr>
        </tfoot>

        <tbody>
          {teachers.length === 0 && (
            <tr>
              <td colSpan={colCount} className="text-center text-[9pt]">
                No teachers found for this selection.
              </td>
            </tr>
          )}
          {teachers.map((t) => {
            const no = state.teachers.findIndex((x) => x.id === t.id) + 1;
            const row = day[t.id] ?? {};
            return (
              <tr key={t.id} style={{ height: rowHeight }}>
                <td className="num font-semibold">{no}</td>
                <td className="num">{t.className}</td>
                <td className="num">{state.campuses.find((c) => c.id === t.campusId)?.name ?? "—"}</td>
                <td className="font-bold !text-left">{t.name}</td>
                {columns.map((c) => {
                  const v = row[c.id] ?? "";
                  if (blank) {
                    if (c.type === "checkbox") return <td key={c.id} className="num"><span className="box" /></td>;
                    if (c.type === "time") return <td key={c.id} className="num"><span className="box-wide" /></td>;
                    if (c.type === "number") return <td key={c.id} className="num"><span className="box-wide" /></td>;
                    return <td key={c.id}><span className="box-wide" /></td>;
                  }
                  if (c.type === "checkbox") {
                    return (
                      <td key={c.id} className="sym">
                        {v === "nr" ? <span className="sym-nr">N/R</span> : CHECK_SYMBOL[v] ?? ""}
                      </td>
                    );
                  }
                  if (c.type === "time" || c.type === "number") return <td key={c.id} className="num font-semibold">{v}</td>;
                  return <td key={c.id} className="!text-left text-[7pt]">{v}</td>;
                })}
              </tr>
            );
          })}

          {!blank && teachers.length > 0 && (
            <tr className="font-bold">
              <td colSpan={4} className="!text-right text-[7.5pt]">
                Totals for {formatLongDate(date)} — Done (✓) per column:
              </td>
              {columns.map((c, i) => (
                <td key={c.id} className="num text-[7.5pt]">
                  {doneTotals[i] !== null ? doneTotals[i] : ""}
                </td>
              ))}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- Monthly summary ---------- */

function MonthlySheet({ state, ym, campusId }: { state: AppState; ym: string; campusId: string }) {
  const teachers: Teacher[] = useMemo(
    () => applyTeacherFilters(state.teachers, { campusId, className: "", search: "" }),
    [state.teachers, campusId],
  );
  const stats = useMemo(() => monthlyStats(state, ym, teachers), [state, ym, teachers]);
  const campusLabel = campusId ? state.campuses.find((c) => c.id === campusId)?.name ?? "" : "All Campuses";
  const cols = [
    { key: "no", label: "No.", w: 0.6 },
    { key: "cls", label: "Class / Section", w: 1.5 },
    { key: "campus", label: "Campus", w: 1.2 },
    { key: "name", label: "Teacher Name", w: 3.8 },
    { key: "days", label: "Days Monitored", w: 1.2 },
    { key: "done", label: "Done (✓)", w: 1.1 },
    { key: "issue", label: "Issues (✗)", w: 1.1 },
    { key: "nr", label: "N/R", w: 1 },
    { key: "avg", label: "Avg Score", w: 1.1 },
    { key: "comp", label: "Compliance %", w: 1.3 },
  ];
  const total = cols.reduce((a, c) => a + c.w, 0);
  const pct = (w: number) => `${((w / total) * 100).toFixed(3)}%`;

  return (
    <div className="sheet">
      <table>
        <colgroup>
          {cols.map((c) => (
            <col key={c.key} style={{ width: pct(c.w) }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th colSpan={cols.length} className="bn !p-0 text-left font-normal">
              <SheetHeaderBlock
                state={state}
                title={`Monthly Monitoring Summary — ${formatMonth(ym)}`}
                columnsCount={cols.length}
                right={
                  <>
                    <div>
                      <b>Month:</b> {formatMonth(ym)}
                    </div>
                    <div>
                      <b>Campus:</b> {campusLabel}
                    </div>
                    <div>
                      <b>Teachers:</b> {teachers.length}
                    </div>
                  </>
                }
              />
            </th>
          </tr>
          <tr>
            {cols.map((c) => (
              <th key={c.key} className={c.key === "name" ? "!text-left" : ""}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tfoot>
          <tr>
            <td colSpan={cols.length} className="bn !p-0">
              <SheetFooterBlock state={state} />
            </td>
          </tr>
        </tfoot>
        <tbody>
          {stats.map((s) => (
            <tr key={s.teacher.id} style={{ height: 18 }}>
              <td className="num font-semibold">{s.no}</td>
              <td className="num">{s.teacher.className}</td>
              <td className="num">{state.campuses.find((c) => c.id === s.teacher.campusId)?.name ?? "—"}</td>
              <td className="font-bold !text-left">{s.teacher.name}</td>
              <td className="num">{s.days}</td>
              <td className="num">{s.done}</td>
              <td className="num">{s.issue}</td>
              <td className="num">{s.nr}</td>
              <td className="num">{s.avgScore === null ? "" : s.avgScore.toFixed(1)}</td>
              <td className="num">{s.compliance === null ? "" : `${s.compliance.toFixed(0)}%`}</td>
            </tr>
          ))}
          {stats.length === 0 && (
            <tr>
              <td colSpan={cols.length} className="text-center">
                No teachers in this selection.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- Public component ---------- */

export default function SheetView({ mode, date, ym, campusId }: SheetProps) {
  const state = useAppState();
  if (mode === "monthly") return <MonthlySheet state={state} ym={ym} campusId={campusId} />;
  return <RegisterSheet state={state} mode={mode} date={date} campusId={campusId} />;
}
