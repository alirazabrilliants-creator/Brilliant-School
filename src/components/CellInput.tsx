import { Clock } from "lucide-react";
import type { MonitorColumn } from "../lib/types";
import { CHECK_TITLE, nextCheck, nowHHMM } from "../lib/utils";
import { cn } from "../utils/cn";

interface Props {
  column: MonitorColumn;
  value: string;
  rowLabel: string;
  onChange: (value: string) => void;
}

/** Interactive register cell – renders the correct control for each column type */
export default function CellInput({ column, value, rowLabel, onChange }: Props) {
  const label = `${column.label} – ${rowLabel}`;

  if (column.type === "checkbox") {
    const tone =
      value === "done"
        ? "text-emerald-600 bg-emerald-500/10 ring-emerald-500/30"
        : value === "issue"
          ? "text-rose-600 bg-rose-500/10 ring-rose-500/30"
          : value === "nr"
            ? "text-amber-700 bg-amber-400/15 ring-amber-500/30"
            : "text-slate-300 bg-white/70 ring-slate-300/70 hover:ring-indigo-300";
    return (
      <button
        type="button"
        onClick={() => onChange(nextCheck(value))}
        title={`${CHECK_TITLE[value] ?? ""} · ${label}`}
        aria-label={label}
        className={cn(
          "mx-auto flex h-8 min-w-[2.25rem] select-none items-center justify-center rounded-lg px-1 text-base font-bold ring-1 ring-inset transition-all duration-150 active:scale-95",
          tone,
        )}
      >
        {value === "done" && "✓"}
        {value === "issue" && "✗"}
        {value === "nr" && <span className="text-[11px] font-bold tracking-tight">N/R</span>}
        {value === "" && <span className="h-3.5 w-3.5 rounded-[4px] border-2 border-current opacity-80" />}
      </button>
    );
  }

  if (column.type === "time") {
    return (
      <div className="flex items-center gap-1">
        <input
          type="time"
          aria-label={label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="field field-sm w-[104px] tabular-nums"
        />
        <button
          type="button"
          title="Stamp current time"
          onClick={() => onChange(nowHHMM())}
          className="btn btn-sm !px-2 !py-1 text-indigo-700"
        >
          <Clock className="h-3.5 w-3.5" />
          <span className="text-[11px]">Now</span>
        </button>
      </div>
    );
  }

  if (column.type === "number") {
    const over = column.max !== undefined && value !== "" && Number(value) > column.max;
    return (
      <input
        type="number"
        inputMode="decimal"
        aria-label={label}
        min={0}
        max={column.max}
        step="any"
        value={value}
        placeholder="—"
        onChange={(e) => onChange(e.target.value)}
        className={cn("field field-sm w-20 text-center font-semibold tabular-nums", over && "!border-rose-400 !text-rose-600")}
      />
    );
  }

  if (column.type === "rating") {
    const opts = column.options && column.options.length ? column.options : ["Excellent", "Good", "Average", "Poor"];
    const tone =
      value === "Excellent"
        ? "text-emerald-700"
        : value === "Good"
          ? "text-sky-700"
          : value === "Average"
            ? "text-amber-700"
            : value === "Poor"
              ? "text-rose-700"
              : "";
    return (
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn("field field-sm w-[124px] font-medium", tone)}
      >
        <option value="">— Select —</option>
        {opts.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    );
  }

  // text
  return (
    <input
      type="text"
      aria-label={label}
      value={value}
      placeholder="Write here…"
      onChange={(e) => onChange(e.target.value)}
      className="field field-sm w-44"
    />
  );
}
