import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, FileText, FileSpreadsheet, Printer, Users, Info, ClipboardList, BarChart3, Download } from "lucide-react";
import { Badge, Button, Card, Field, PageHeader, notify } from "../components/ui";
import SheetView, { type SheetMode } from "../components/Sheet";
import { setSelectedDate, useAppState } from "../lib/store";
import { applyTeacherFilters, monthlyRows, registerRows } from "../lib/reports";
import { downloadFile, formatLongDate, formatMonth, toCSV, toExcelHTML } from "../lib/utils";
import { cn } from "../utils/cn";

const MODES: { key: SheetMode; title: string; desc: string; icon: typeof FileText }[] = [
  { key: "blank", title: "Blank register sheet", desc: "Official form with saved teachers, classes, campuses and empty tick-boxes for hand filling.", icon: FileText },
  { key: "daily", title: "Filled daily register", desc: "Completed monitoring sheet for the selected date, with totals.", icon: ClipboardList },
  { key: "monthly", title: "Monthly summary", desc: "Per-teacher totals for a month: days monitored, ✓, ✗, N/R and scores.", icon: BarChart3 },
];

const SHEET_PX = 1123; // A4 landscape width at 96 dpi

export default function Print() {
  const state = useAppState();
  const { selectedDate, campuses, teachers } = state;
  const [mode, setMode] = useState<SheetMode>("daily");
  const [campusId, setCampusId] = useState("");
  const [ym, setYm] = useState(selectedDate.slice(0, 7));
  const previewRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const printRoot = useMemo(() => {
    let el = document.getElementById("print-root");
    if (!el) {
      el = document.createElement("div");
      el.id = "print-root";
      document.body.appendChild(el);
    }
    return el;
  }, []);

  // Keep the preview fitted to the available width
  useLayoutEffect(() => {
    const el = previewRef.current;
    if (!el) return;
    const update = () => setScale(Math.min(1, (el.clientWidth - 16) / SHEET_PX));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    setYm(selectedDate.slice(0, 7));
  }, [selectedDate]);

  const visibleCount = applyTeacherFilters(teachers, { campusId, className: "", search: "" }).length;
  const campusLabel = campusId ? campuses.find((c) => c.id === campusId)?.name ?? "" : "All campuses";

  const handlePrint = () => {
    if (!teachers.length) return notify("Add teachers before printing.", "error");
    const prevTitle = document.title;
    const fileDate = mode === "monthly" ? ym : selectedDate;
    const kind = mode === "blank" ? "Blank-Register" : mode === "daily" ? "Daily-Register" : "Monthly-Summary";
    document.title = `${kind}_${fileDate}`;
    const restore = () => (document.title = prevTitle);
    window.addEventListener("afterprint", restore, { once: true });
    setTimeout(() => window.print(), 50);
  };

  const exportCSV = () => {
    const list = applyTeacherFilters(teachers, { campusId, className: "", search: "" });
    if (mode === "monthly") {
      downloadFile(`monthly-summary-${ym}.csv`, toCSV(monthlyRows(state, ym, list)), "text/csv");
    } else {
      downloadFile(`register-${selectedDate}.csv`, toCSV(registerRows(state, selectedDate, list)), "text/csv");
    }
    notify("CSV downloaded");
  };

  const exportXLS = () => {
    const list = applyTeacherFilters(teachers, { campusId, className: "", search: "" });
    if (mode === "monthly") {
      downloadFile(`monthly-summary-${ym}.xls`, toExcelHTML(`Monthly ${ym}`, monthlyRows(state, ym, list)), "application/vnd.ms-excel");
    } else {
      downloadFile(`register-${selectedDate}.xls`, toExcelHTML(`Register ${selectedDate}`, registerRows(state, selectedDate, list)), "application/vnd.ms-excel");
    }
    notify("Excel file downloaded");
  };

  const sheetProps = { mode, date: selectedDate, ym, campusId };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        icon={<Printer className="h-5 w-5" />}
        title="Print Center"
        subtitle="Generate official A4 landscape registers with your logo, rules and contact details on every page."
        actions={
          <Button variant="primary" onClick={handlePrint}>
            <Printer className="h-4 w-4" /> Print / Save PDF
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
        {/* Controls */}
        <div className="no-print flex flex-col gap-4 xl:sticky xl:top-6 xl:self-start">
          <Card>
            <h3 className="mb-3 font-semibold text-slate-900">1. Choose report</h3>
            <div className="flex flex-col gap-2">
              {MODES.map((m) => {
                const I = m.icon;
                const active = mode === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setMode(m.key)}
                    className={cn(
                      "flex items-start gap-3 rounded-2xl border p-3 text-left transition",
                      active ? "border-indigo-400 bg-white/90 ring-2 ring-indigo-300/50 shadow-md" : "border-white/80 bg-white/50 hover:bg-white/80",
                    )}
                  >
                    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", active ? "prism-icon text-white" : "bg-indigo-500/10 text-indigo-700")}>
                      <I className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-slate-900">{m.title}</span>
                      <span className="block text-xs leading-snug text-slate-500">{m.desc}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card className="flex flex-col gap-4">
            <h3 className="font-semibold text-slate-900">2. Filter</h3>
            {mode === "monthly" ? (
              <Field label="Month">
                <input type="month" className="field" value={ym} onChange={(e) => e.target.value && setYm(e.target.value)} />
              </Field>
            ) : (
              <Field label="Monitoring date" hint="Shared with the Register and the top bar.">
                <div className="relative">
                  <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-600" />
                  <input
                    type="date"
                    className="field pl-9"
                    value={selectedDate}
                    onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                  />
                </div>
              </Field>
            )}
            <Field label="Campus">
              <div className="relative">
                <Users className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-600" />
                <select className="field pl-9" value={campusId} onChange={(e) => setCampusId(e.target.value)}>
                  <option value="">All campuses</option>
                  {campuses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </Field>
            <div className="flex flex-wrap gap-2">
              <Badge tone="indigo">{visibleCount} teacher(s)</Badge>
              <Badge tone="sky">{campusLabel}</Badge>
              <Badge tone="violet">{mode === "monthly" ? formatMonth(ym) : formatLongDate(selectedDate)}</Badge>
            </div>
          </Card>

          <Card className="flex flex-col gap-3">
            <h3 className="font-semibold text-slate-900">3. Export</h3>
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={exportCSV}>
                <Download className="h-4 w-4" /> CSV
              </Button>
              <Button onClick={exportXLS}>
                <FileSpreadsheet className="h-4 w-4" /> Excel
              </Button>
            </div>
            <div className="flex gap-2 rounded-2xl bg-sky-500/10 p-3 text-xs leading-relaxed text-sky-900 ring-1 ring-sky-500/20">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                In the print dialog choose <b>Landscape</b>, paper <b>A4</b>, margins <b>Default</b> and enable <b>Background graphics</b> for the best result.
              </span>
            </div>
          </Card>
        </div>

        {/* Preview */}
        <div className="flex min-w-0 flex-col gap-3">
          <Card className="!p-3 sm:!p-4">
            <div className="mb-3 flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-indigo-600" />
                <span className="text-sm font-semibold text-slate-900">Print preview</span>
              </div>
              <span className="text-xs text-slate-500">A4 landscape · what you see is what prints</span>
            </div>
            <div ref={previewRef} className="scroll-thin w-full overflow-x-auto rounded-2xl bg-slate-200/60 p-2 sm:p-4">
              <div style={{ zoom: scale, width: SHEET_PX }} className="mx-auto">
                {teachers.length === 0 ? (
                  <div className="rounded-xl bg-white p-10 text-center text-slate-500">Add teachers to generate a register.</div>
                ) : (
                  <SheetView {...sheetProps} />
                )}
              </div>
            </div>
          </Card>
          <p className="no-print px-1 text-xs text-slate-500">
            <Info className="mr-1 inline h-3.5 w-3.5" />
            The logo, school name, register rules, footer contact details and column headers are repeated on every printed page automatically.
          </p>
        </div>
      </div>

      {/* Print-only copy of the sheet (hidden on screen, the only thing visible when printing) */}
      {createPortal(<SheetView {...sheetProps} />, printRoot)}
    </div>
  );
}
