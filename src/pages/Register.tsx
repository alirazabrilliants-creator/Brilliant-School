import { useMemo, useState } from "react";
import { ClipboardCheck, Download, FileSpreadsheet, Printer, Search, Users, X, Columns3 } from "lucide-react";
import { Badge, Button, Card, EmptyState, Field, PageHeader, notify } from "../components/ui";
import CellInput from "../components/CellInput";
import { navigate } from "../components/Layout";
import { setEntry, useAppState } from "../lib/store";
import { applyTeacherFilters, distinctClasses, registerRows, type Filters } from "../lib/reports";
import { columnTypeLabel } from "../lib/reports";
import { downloadFile, formatLongDate, isMonitored, toCSV, toExcelHTML, CHECK_SYMBOL } from "../lib/utils";
import type { MonitorColumn } from "../lib/types";
import { cn } from "../utils/cn";

const LEFT_COLS = [
  { key: "no", label: "No.", w: 52 },
  { key: "class", label: "Class", w: 84 },
  { key: "campus", label: "Campus", w: 70 },
  { key: "name", label: "Teacher Name", w: 200 },
];
const LEFT_OFFSETS = LEFT_COLS.reduce<number[]>((acc, _c, i) => {
  acc.push(i === 0 ? 0 : acc[i - 1] + LEFT_COLS[i - 1].w);
  return acc;
}, []);

function colWidth(c: MonitorColumn): number {
  switch (c.type) {
    case "checkbox":
      return 78;
    case "time":
      return 152;
    case "number":
      return 100;
    case "text":
      return 196;
    case "rating":
      return 150;
  }
}

const TYPE_DOT: Record<string, string> = {
  checkbox: "bg-emerald-500",
  time: "bg-sky-500",
  number: "bg-amber-500",
  text: "bg-violet-500",
  rating: "bg-indigo-500",
};

export default function Register() {
  const state = useAppState();
  const { selectedDate, teachers, columns, campuses, entries } = state;
  const [filters, setFilters] = useState<Filters>({ campusId: "", className: "", search: "" });

  const classes = useMemo(() => distinctClasses(teachers), [teachers]);
  const visible = useMemo(() => applyTeacherFilters(teachers, filters), [teachers, filters]);
  const day = entries[selectedDate] ?? {};

  const monitoredCount = teachers.filter((t) => isMonitored(day, t.id)).length;
  const totals = useMemo(() => {
    let done = 0;
    let issue = 0;
    for (const t of teachers) {
      const row = day[t.id];
      if (!row) continue;
      for (const c of columns) {
        if (c.type !== "checkbox") continue;
        if (row[c.id] === "done") done++;
        if (row[c.id] === "issue") issue++;
      }
    }
    return { done, issue };
  }, [day, teachers, columns]);

  const filtersActive = !!(filters.campusId || filters.className || filters.search);
  const tableWidth = LEFT_COLS.reduce((a, c) => a + c.w, 0) + columns.reduce((a, c) => a + colWidth(c), 0);

  const exportCSV = () => {
    const rows = registerRows(state, selectedDate, visible);
    downloadFile(`register-${selectedDate}.csv`, toCSV(rows), "text/csv");
    notify("Register exported as CSV");
  };
  const exportXLS = () => {
    const rows = registerRows(state, selectedDate, visible);
    downloadFile(`register-${selectedDate}.xls`, toExcelHTML(`Register ${selectedDate}`, rows), "application/vnd.ms-excel");
    notify("Register exported for Excel");
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        icon={<ClipboardCheck className="h-5 w-5" />}
        title="Daily Monitoring Register"
        subtitle={`${formatLongDate(selectedDate)} · changes save automatically to this device`}
        actions={
          <>
            <Button size="sm" onClick={exportCSV} disabled={!teachers.length}>
              <Download className="h-4 w-4" /> CSV
            </Button>
            <Button size="sm" onClick={exportXLS} disabled={!teachers.length}>
              <FileSpreadsheet className="h-4 w-4" /> Excel
            </Button>
            <Button size="sm" variant="primary" onClick={() => navigate("print")}>
              <Printer className="h-4 w-4" /> Print Center
            </Button>
          </>
        }
      />

      {/* Stats + filters */}
      <Card className="!p-4 sm:!p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          <Field label="Search teacher" className="md:col-span-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className="field pl-9"
                placeholder="Type a teacher name…"
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              />
            </div>
          </Field>
          <Field label="Campus" className="md:col-span-2">
            <select className="field" value={filters.campusId} onChange={(e) => setFilters({ ...filters, campusId: e.target.value })}>
              <option value="">All campuses</option>
              {campuses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Class" className="md:col-span-2">
            <select className="field" value={filters.className} onChange={(e) => setFilters({ ...filters, className: e.target.value })}>
              <option value="">All classes</option>
              {classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex flex-wrap items-center gap-2 md:col-span-4 md:justify-end">
            <Badge tone="indigo">
              <Users className="h-3 w-3" /> {visible.length} / {teachers.length} shown
            </Badge>
            <Badge tone="emerald">✓ Monitored {monitoredCount}</Badge>
            <Badge tone="emerald">✓ {totals.done}</Badge>
            <Badge tone="rose">✗ {totals.issue}</Badge>
            {filtersActive && (
              <Button size="sm" variant="ghost" onClick={() => setFilters({ campusId: "", className: "", search: "" })}>
                <X className="h-3.5 w-3.5" /> Clear
              </Button>
            )}
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Tap ✓ / ✗ / N/R to cycle a status. Use <b>Now</b> to stamp the arrival time. Left columns and headers stay pinned while you scroll.
        </p>
      </Card>

      {!teachers.length || !columns.length ? (
        <Card>
          <EmptyState
            icon={<Columns3 className="h-6 w-6" />}
            title={!teachers.length ? "No teachers yet" : "No monitoring columns yet"}
            text={
              !teachers.length
                ? "Add teachers in Teachers & Campuses to start the register."
                : "Add monitoring columns in the Columns page to build the register."
            }
          />
        </Card>
      ) : (
        <div className="table-shell relative max-h-[calc(100dvh-320px)] min-h-[320px] overflow-auto scroll-thin">
          <table className="border-separate border-spacing-0 text-sm" style={{ width: tableWidth, minWidth: "100%" }}>
            <colgroup>
              {LEFT_COLS.map((c) => (
                <col key={c.key} style={{ width: c.w }} />
              ))}
              {columns.map((c) => (
                <col key={c.id} style={{ width: colWidth(c) }} />
              ))}
            </colgroup>

            <thead>
              <tr>
                {LEFT_COLS.map((c, i) => (
                  <th
                    key={c.key}
                    className="sticky top-0 z-30 border-b border-r border-white/80 bg-[#f1f4ff] px-2 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-600"
                    style={{ left: LEFT_OFFSETS[i], minWidth: c.w, maxWidth: c.w }}
                  >
                    {c.label}
                  </th>
                ))}
                {columns.map((c) => (
                  <th
                    key={c.id}
                    className="sticky top-0 z-20 border-b border-r border-white/80 bg-[#f1f4ff] px-2 py-2 text-left align-top"
                    style={{ minWidth: colWidth(c) }}
                  >
                    <div className="flex flex-col gap-1">
                      <span className="text-xs font-semibold leading-tight text-slate-800">{c.label}</span>
                      <span className="w-fit rounded-md bg-white/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 ring-1 ring-slate-200">
                        <span className={cn("mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle", TYPE_DOT[c.type])} />
                        {columnTypeLabel(c)}
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {visible.length === 0 && (
                <tr>
                  <td colSpan={LEFT_COLS.length + columns.length}>
                    <EmptyState icon={<Search className="h-6 w-6" />} title="No teachers match your filters" text="Try a different campus, class or name." />
                  </td>
                </tr>
              )}
              {visible.map((t) => {
                const globalNo = teachers.findIndex((x) => x.id === t.id) + 1;
                const row = day[t.id] ?? {};
                const monitored = isMonitored(day, t.id);
                const campus = campuses.find((c) => c.id === t.campusId)?.name ?? "—";
                const rowBg = monitored ? "bg-emerald-50/70" : "bg-white/80";
                return (
                  <tr key={t.id} className="group">
                    <td
                      className={cn("sticky z-10 border-b border-r border-white/70 px-2 py-1.5 text-center font-semibold tabular-nums text-slate-700", rowBg)}
                      style={{ left: LEFT_OFFSETS[0], minWidth: LEFT_COLS[0].w, maxWidth: LEFT_COLS[0].w }}
                    >
                      <span className="inline-flex items-center gap-1">
                        {monitored && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
                        {globalNo}
                      </span>
                    </td>
                    <td
                      className={cn("sticky z-10 border-b border-r border-white/70 px-2 py-1.5 font-medium text-indigo-700", rowBg)}
                      style={{ left: LEFT_OFFSETS[1], minWidth: LEFT_COLS[1].w, maxWidth: LEFT_COLS[1].w }}
                    >
                      {t.className}
                    </td>
                    <td
                      className={cn("sticky z-10 border-b border-r border-white/70 px-2 py-1.5 text-slate-700", rowBg)}
                      style={{ left: LEFT_OFFSETS[2], minWidth: LEFT_COLS[2].w, maxWidth: LEFT_COLS[2].w }}
                    >
                      {campus}
                    </td>
                    <td
                      className={cn("sticky z-10 border-b border-r border-white/70 px-2 py-1.5 font-semibold text-slate-900 shadow-[4px_0_8px_-6px_rgba(30,41,110,0.35)]", rowBg)}
                      style={{ left: LEFT_OFFSETS[3], minWidth: LEFT_COLS[3].w, maxWidth: LEFT_COLS[3].w }}
                    >
                      <span className="block truncate" title={t.name}>
                        {t.name}
                      </span>
                    </td>
                    {columns.map((c) => (
                      <td key={c.id} className="border-b border-r border-white/60 bg-white/40 px-2 py-1.5 text-center transition-colors group-hover:bg-white/70">
                        <CellInput
                          column={c}
                          value={row[c.id] ?? ""}
                          rowLabel={t.name}
                          onChange={(v) => setEntry(selectedDate, t.id, c.id, v)}
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-slate-500">
        Symbols used in print & exports: {CHECK_SYMBOL.done} Done · {CHECK_SYMBOL.issue} Issue · N/R Not required. Green rows are teachers already monitored on this date.
      </p>
    </div>
  );
}
