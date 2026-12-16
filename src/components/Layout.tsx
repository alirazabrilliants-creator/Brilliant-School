import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  Printer,
  Settings as SettingsIcon,
  SlidersHorizontal,
  Users,
  Wifi,
  WifiOff,
  Loader2,
} from "lucide-react";
import { cn } from "../utils/cn";
import { addDays, fetchServerTimeOffset, formatLongDate, toISODate, todayISO } from "../lib/utils";
import { setSelectedDate, useAppState, useSaveStatus } from "../lib/store";

/* ---------------- Routing (hash based, instant, no reload) ---------------- */

export type PageKey = "dashboard" | "register" | "teachers" | "columns" | "print" | "settings";

export const PAGES: { key: PageKey; label: string; short: string; icon: typeof LayoutDashboard; desc: string }[] = [
  { key: "dashboard", label: "Dashboard & Analytics", short: "Dashboard", icon: LayoutDashboard, desc: "Overview of teachers, campuses and today's monitoring." },
  { key: "register", label: "Daily Monitoring Register", short: "Register", icon: ClipboardCheck, desc: "Record daily monitoring entries for every teacher." },
  { key: "teachers", label: "Teachers & Campuses", short: "Teachers", icon: Users, desc: "Add, edit, delete and reorder teachers and campuses." },
  { key: "columns", label: "Monitoring Columns", short: "Columns", icon: SlidersHorizontal, desc: "Design the register schema and input types." },
  { key: "print", label: "Print Center", short: "Print", icon: Printer, desc: "Blank or filled register sheets, ready for A4 printing." },
  { key: "settings", label: "School Branding & Settings", short: "Settings", icon: SettingsIcon, desc: "Logo, school details, contact info and data backup." },
];

const VALID = new Set<string>(PAGES.map((p) => p.key));

export function currentPageFromHash(): PageKey {
  const raw = window.location.hash.replace(/^#\/?/, "").split("?")[0] as PageKey;
  return VALID.has(raw) ? raw : "dashboard";
}

export function useHashPage(): PageKey {
  const [page, setPage] = useState<PageKey>(currentPageFromHash);
  useEffect(() => {
    const onChange = () => {
      setPage(currentPageFromHash());
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return page;
}

export function navigate(page: PageKey) {
  window.location.hash = `#/${page}`;
}

/* ---------------- Live synced clock ---------------- */

export type SyncState = "syncing" | "synced" | "device";

export function useLiveClock() {
  const [offset, setOffset] = useState(0);
  const [sync, setSync] = useState<SyncState>("syncing");
  const [now, setNow] = useState(() => Date.now());

  const resync = useCallback(async () => {
    setSync("syncing");
    const off = await fetchServerTimeOffset();
    if (off === null) {
      setOffset(0);
      setSync("device");
    } else {
      setOffset(off);
      setSync("synced");
    }
  }, []);

  useEffect(() => {
    void resync();
    const syncTimer = setInterval(resync, 10 * 60 * 1000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(syncTimer);
      clearInterval(tick);
    };
  }, [resync]);

  return { date: new Date(now + offset), sync, resync };
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

/* ---------------- Sidebar ---------------- */

function Brand() {
  const { settings } = useAppState();
  return (
    <div className="flex items-center gap-3 px-2 pb-4 pt-1">
      {settings.logo ? (
        <img src={settings.logo} alt="School logo" className="h-11 w-11 shrink-0 rounded-xl bg-white/90 object-contain p-1" />
      ) : (
        <div className="prism-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white">
          <GraduationCap className="h-6 w-6" />
        </div>
      )}
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-white">{settings.schoolName}</p>
        <p className="truncate text-[11px] uppercase tracking-wider text-slate-300">Teacher Monitoring</p>
      </div>
    </div>
  );
}

function SaveIndicator() {
  const { status, lastSavedAt } = useSaveStatus();
  const time = lastSavedAt ? new Date(lastSavedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
  return (
    <div className="flex items-center gap-2 text-[11px] text-slate-300">
      <span
        className={cn(
          "h-2 w-2 rounded-full",
          status === "saving" ? "animate-pulse bg-amber-400" : "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]",
        )}
      />
      {status === "saving" ? "Saving…" : `Saved on this device${time ? ` · ${time}` : ""}`}
    </div>
  );
}

export function Sidebar({ page }: { page: PageKey }) {
  return (
    <div className="glass-dark flex h-full w-full flex-col p-4">
      <Brand />
      <nav className="scroll-thin flex flex-1 flex-col gap-1 overflow-y-auto">
        {PAGES.map((p) => {
          const Icon = p.icon;
          return (
            <a key={p.key} href={`#/${p.key}`} className={cn("nav-link", page === p.key && "active")}>
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span>{p.short}</span>
            </a>
          );
        })}
      </nav>
      <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-3">
        <SaveIndicator />
        <p className="mt-1 text-[11px] leading-snug text-slate-400">
          All data is stored privately in this browser. Export a backup from Settings.
        </p>
      </div>
    </div>
  );
}

/* ---------------- Top bar: clock + date selector ---------------- */

export function TopBar({ page }: { page: PageKey }) {
  const { selectedDate } = useAppState();
  const { date, sync, resync } = useLiveClock();
  const meta = PAGES.find((p) => p.key === page)!;
  const isToday = selectedDate === todayISO();

  const h = date.getHours();
  const h12 = h % 12 === 0 ? 12 : h % 12;

  return (
    <div className="no-print glass flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-600">{meta.short}</p>
        <h2 className="truncate text-lg font-semibold text-slate-900 sm:text-xl">{meta.label}</h2>
        <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{meta.desc}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:gap-4">
        {/* Live digital clock */}
        <div className="flex items-center gap-3 rounded-2xl border border-white/90 bg-white/60 px-4 py-2 shadow-sm">
          <div className="text-right">
            <p className="font-mono text-2xl font-semibold tabular-nums tracking-tight text-slate-900 sm:text-[26px]">
              {pad(h12)}:{pad(date.getMinutes())}
              <span className="text-base text-slate-500">:{pad(date.getSeconds())}</span>
              <span className="ml-1 text-xs font-semibold text-indigo-600">{h < 12 ? "AM" : "PM"}</span>
            </p>
            <p className="text-[11px] text-slate-500">{formatLongDate(toISODate(date))}</p>
          </div>
          <button
            type="button"
            onClick={() => void resync()}
            title={sync === "synced" ? "Synced with internet/server time – click to re-sync" : sync === "device" ? "Using device time – click to retry sync" : "Syncing…"}
            className="btn btn-ghost btn-sm !px-2"
            aria-label="Re-sync time"
          >
            {sync === "syncing" ? (
              <Loader2 className="h-4 w-4 animate-spin text-slate-500" />
            ) : sync === "synced" ? (
              <Wifi className="h-4 w-4 text-emerald-600" />
            ) : (
              <WifiOff className="h-4 w-4 text-amber-600" />
            )}
          </button>
        </div>

        {/* Monitoring date selector */}
        <div className="flex items-center gap-1.5 rounded-2xl border border-white/90 bg-white/60 p-1.5 shadow-sm">
          <button
            type="button"
            className="btn btn-ghost btn-sm !px-2"
            aria-label="Previous day"
            onClick={() => setSelectedDate(addDays(selectedDate, -1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <label className="relative flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1 hover:bg-white/70">
            <CalendarDays className="h-4 w-4 text-indigo-600" />
            <div className="flex flex-col">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Monitoring date</span>
              <span className="text-sm font-semibold text-slate-900">{formatLongDate(selectedDate).replace(/^\w+,\s*/, "")}</span>
            </div>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="absolute inset-0 cursor-pointer opacity-0"
              aria-label="Select monitoring date"
            />
          </label>
          <button
            type="button"
            className="btn btn-ghost btn-sm !px-2"
            aria-label="Next day"
            onClick={() => setSelectedDate(addDays(selectedDate, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {!isToday && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setSelectedDate(todayISO())}>
              Today
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Shell ---------------- */

export function AppShell({ page, children }: { page: PageKey; children: ReactNode }) {
  return (
    <div className="relative min-h-dvh">
      <div className="app-bg" aria-hidden="true">
        <div className="prism-beam" />
      </div>

      <div className="flex min-h-dvh">
        {/* Desktop sidebar */}
        <aside className="no-print sticky top-0 hidden h-dvh w-64 shrink-0 p-4 lg:block xl:w-72">
          <Sidebar page={page} />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile / tablet navigation */}
          <div className="no-print sticky top-0 z-30 px-3 pt-3 lg:hidden">
            <div className="glass-dark flex items-center gap-2 overflow-x-auto p-2 scroll-thin">
              {PAGES.map((p) => {
                const Icon = p.icon;
                return (
                  <a key={p.key} href={`#/${p.key}`} className={cn("nav-link shrink-0 !px-3 !py-2 text-[13px]", page === p.key && "active")}>
                    <Icon className="h-4 w-4" />
                    {p.short}
                  </a>
                );
              })}
            </div>
          </div>

          <main className="flex min-w-0 flex-1 flex-col gap-4 p-3 sm:p-5 lg:p-7">
            <TopBar page={page} />
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
