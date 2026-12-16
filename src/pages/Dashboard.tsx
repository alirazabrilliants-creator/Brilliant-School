import { useMemo, type ReactNode } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Columns3,
  Download,
  Printer,
  Settings as SettingsIcon,
  TrendingUp,
  Users,
  XCircle,
  Plus,
  ArrowRight,
} from "lucide-react";
import { Badge, Button, Card, PageHeader } from "../components/ui";
import { navigate } from "../components/Layout";
import { useAppState } from "../lib/store";
import { monthlyStats } from "../lib/reports";
import { addDays, formatLongDate, formatShortDate, isMonitored } from "../lib/utils";
import { cn } from "../utils/cn";

function StatCard({
  label,
  value,
  sub,
  icon,
  gradient,
}: {
  label: string;
  value: number | string;
  sub: string;
  icon: ReactNode;
  gradient: string;
}) {
  return (
    <Card className="relative overflow-hidden !p-5">
      <div className={cn("absolute -right-6 -top-6 h-24 w-24 rounded-full opacity-40 blur-2xl", gradient)} />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-bold tabular-nums tracking-tight text-slate-900 sm:text-4xl">{value}</p>
          <p className="mt-1 text-xs text-slate-500">{sub}</p>
        </div>
        <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg", gradient)}>{icon}</div>
      </div>
    </Card>
  );
}

function Bar({ value, className }: { value: number; className?: string }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900/10">
      <div
        className={cn("h-full rounded-full transition-all duration-500", className)}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

export default function Dashboard() {
  const state = useAppState();
  const { teachers, campuses, columns, entries, selectedDate, settings } = state;
  const day = entries[selectedDate] ?? {};
  const ym = selectedDate.slice(0, 7);

  const kpi = useMemo(() => {
    const monitored = teachers.filter((t) => isMonitored(day, t.id)).length;
    let issues = 0;
    let done = 0;
    for (const t of teachers) {
      const row = day[t.id];
      if (!row) continue;
      for (const c of columns) {
        if (c.type !== "checkbox") continue;
        if (row[c.id] === "issue") issues++;
        if (row[c.id] === "done") done++;
      }
    }
    return {
      monitored,
      pending: teachers.length - monitored,
      coverage: teachers.length ? (monitored / teachers.length) * 100 : 0,
      issues,
      done,
    };
  }, [teachers, columns, day]);

  const campusRows = useMemo(() => {
    const monthly = monthlyStats(state, ym, teachers);
    return campuses.map((c) => {
      const ts = teachers.filter((t) => t.campusId === c.id);
      const mon = ts.filter((t) => isMonitored(day, t.id)).length;
      let done = 0;
      let issue = 0;
      for (const t of ts) {
        const row = day[t.id];
        if (!row) continue;
        for (const col of columns) {
          if (col.type !== "checkbox") continue;
          if (row[col.id] === "done") done++;
          if (row[col.id] === "issue") issue++;
        }
      }
      const mStats = monthly.filter((m) => m.teacher.campusId === c.id);
      const mDone = mStats.reduce((a, s) => a + s.done, 0);
      const mIssue = mStats.reduce((a, s) => a + s.issue, 0);
      return {
        id: c.id,
        name: c.name,
        teachers: ts.length,
        monitored: mon,
        coverage: ts.length ? (mon / ts.length) * 100 : 0,
        done,
        issue,
        today: done + issue ? (done / (done + issue)) * 100 : null,
        month: mDone + mIssue ? (mDone / (mDone + mIssue)) * 100 : null,
      };
    });
  }, [state, campuses, teachers, columns, day, ym]);

  const trend = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => addDays(selectedDate, i - 6));
    return days.map((d) => {
      const rec = entries[d] ?? {};
      const count = teachers.filter((t) => isMonitored(rec, t.id)).length;
      return { date: d, count };
    });
  }, [selectedDate, entries, teachers]);
  const trendMax = Math.max(1, teachers.length, ...trend.map((t) => t.count));

  const pendingList = teachers.filter((t) => !isMonitored(day, t.id));
  const campusName = (id: string) => campuses.find((c) => c.id === id)?.name ?? "—";
  const hasData = teachers.length > 0;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        icon={<TrendingUp className="h-5 w-5" />}
        title={`Welcome to ${settings.schoolName}`}
        subtitle={`Monitoring overview for ${formatLongDate(selectedDate)}`}
        actions={
          <Button variant="primary" onClick={() => navigate("register")}>
            <ClipboardCheck className="h-4 w-4" /> Open today's register
          </Button>
        }
      />

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Total Teachers" value={teachers.length} sub="Across all campuses" icon={<Users className="h-5 w-5" />} gradient="bg-gradient-to-br from-indigo-500 to-violet-600" />
        <StatCard label="Campuses" value={campuses.length} sub={campuses.map((c) => c.name).join(" · ") || "None yet"} icon={<Building2 className="h-5 w-5" />} gradient="bg-gradient-to-br from-sky-500 to-cyan-600" />
        <StatCard
          label="Monitored Today"
          value={kpi.monitored}
          sub={`${kpi.coverage.toFixed(0)}% coverage · ${kpi.issues} issue(s)`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          gradient="bg-gradient-to-br from-emerald-500 to-teal-600"
        />
        <StatCard label="Pending Checks" value={kpi.pending} sub="Teachers not yet monitored" icon={<AlertCircle className="h-5 w-5" />} gradient="bg-gradient-to-br from-amber-500 to-orange-600" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Campus performance */}
        <Card className="!p-0 xl:col-span-2">
          <div className="flex items-center justify-between gap-2 border-b border-white/70 p-4 sm:p-5">
            <div>
              <h3 className="font-semibold text-slate-900">Campus-wise performance</h3>
              <p className="text-xs text-slate-500">Coverage and compliance for {formatShortDate(selectedDate)} and the current month</p>
            </div>
            <Button size="sm" onClick={() => navigate("print")}>
              <Printer className="h-4 w-4" /> Report
            </Button>
          </div>
          {campusRows.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No campuses yet. Add campuses in Teachers &amp; Campuses.</p>
          ) : (
            <div className="scroll-thin overflow-x-auto">
              <table className="w-full min-w-[620px] text-sm">
                <thead>
                  <tr className="bg-white/50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-2.5">Campus</th>
                    <th className="px-4 py-2.5 text-center">Teachers</th>
                    <th className="px-4 py-2.5 w-[200px]">Today's coverage</th>
                    <th className="px-4 py-2.5 text-center">✓ / ✗ today</th>
                    <th className="px-4 py-2.5 w-[180px]">Month compliance</th>
                  </tr>
                </thead>
                <tbody>
                  {campusRows.map((r) => (
                    <tr key={r.id} className="border-t border-white/70 hover:bg-white/50">
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-2 font-semibold text-slate-900">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/10 text-xs text-indigo-700">{r.name.slice(0, 2)}</span>
                          {r.name}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center tabular-nums">{r.teachers}</td>
                      <td className="px-4 py-3">
                        <div className="mb-1 flex justify-between text-xs text-slate-600">
                          <span>
                            {r.monitored}/{r.teachers}
                          </span>
                          <span className="font-semibold">{r.coverage.toFixed(0)}%</span>
                        </div>
                        <Bar value={r.coverage} className="bg-gradient-to-r from-indigo-500 to-fuchsia-500" />
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="font-semibold text-emerald-700">{r.done}</span>
                        <span className="mx-1 text-slate-400">/</span>
                        <span className="font-semibold text-rose-600">{r.issue}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="mb-1 flex justify-between text-xs text-slate-600">
                          <span>Compliance</span>
                          <span className="font-semibold">{r.month === null ? "—" : `${r.month.toFixed(0)}%`}</span>
                        </div>
                        <Bar value={r.month ?? 0} className="bg-gradient-to-r from-emerald-500 to-teal-500" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Quick actions */}
        <Card className="flex flex-col gap-3">
          <h3 className="font-semibold text-slate-900">Quick actions</h3>
          <div className="grid grid-cols-1 gap-2">
            {[
              { label: "Record today's monitoring", icon: ClipboardCheck, go: "register" as const },
              { label: "Add or edit teachers", icon: Plus, go: "teachers" as const },
              { label: "Design monitoring columns", icon: Columns3, go: "columns" as const },
              { label: "Print blank register", icon: Printer, go: "print" as const },
              { label: "Backup & export data", icon: Download, go: "settings" as const },
              { label: "School branding & contact", icon: SettingsIcon, go: "settings" as const },
            ].map((a) => {
              const I = a.icon;
              return (
                <button
                  key={a.label}
                  type="button"
                  onClick={() => navigate(a.go)}
                  className="group flex items-center gap-3 rounded-2xl border border-white/80 bg-white/55 p-3 text-left transition hover:bg-white/90 hover:shadow-md"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-700">
                    <I className="h-4 w-4" />
                  </span>
                  <span className="flex-1 text-sm font-medium text-slate-800">{a.label}</span>
                  <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-indigo-600" />
                </button>
              );
            })}
          </div>
        </Card>

        {/* 7-day trend */}
        <Card className="xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-slate-900">Last 7 days — teachers monitored</h3>
              <p className="text-xs text-slate-500">Daily activity trend ending on the selected date</p>
            </div>
            <Badge tone="emerald">
              <CheckCircle2 className="h-3 w-3" /> {kpi.done} done today
            </Badge>
          </div>
          {!hasData ? (
            <p className="text-sm text-slate-500">Add teachers to see analytics.</p>
          ) : (
            <div className="flex h-44 items-end gap-2 sm:gap-4">
              {trend.map((t) => {
                const h = (t.count / trendMax) * 100;
                const isSel = t.date === selectedDate;
                return (
                  <div key={t.date} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                    <span className="text-xs font-semibold tabular-nums text-slate-700">{t.count}</span>
                    <div className="flex h-full w-full items-end">
                      <div
                        className={cn(
                          "w-full rounded-t-xl transition-all duration-700",
                          isSel ? "bg-gradient-to-t from-fuchsia-600 via-violet-500 to-indigo-400 shadow-lg shadow-violet-400/40" : "bg-gradient-to-t from-indigo-300/70 to-sky-200/80",
                        )}
                        style={{ height: `${Math.max(h, t.count ? 6 : 2)}%` }}
                        title={`${formatLongDate(t.date)}: ${t.count} monitored`}
                      />
                    </div>
                    <span className={cn("text-[11px]", isSel ? "font-bold text-indigo-700" : "text-slate-500")}>{formatShortDate(t.date)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Pending list */}
        <Card className="!p-0">
          <div className="flex items-center justify-between border-b border-white/70 p-4 sm:p-5">
            <div>
              <h3 className="font-semibold text-slate-900">Pending checks</h3>
              <p className="text-xs text-slate-500">Not yet monitored on {formatShortDate(selectedDate)}</p>
            </div>
            <Badge tone={kpi.pending ? "amber" : "emerald"}>{kpi.pending}</Badge>
          </div>
          {pendingList.length === 0 ? (
            <div className="flex flex-col items-center gap-2 p-8 text-center text-sm text-slate-600">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
              All teachers have been monitored for this date.
            </div>
          ) : (
            <ul className="scroll-thin max-h-72 divide-y divide-white/70 overflow-y-auto">
              {pendingList.slice(0, 40).map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => navigate("register")} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-white/60">
                    <XCircle className="h-4 w-4 shrink-0 text-amber-500" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-900">{t.name}</span>
                      <span className="block text-xs text-slate-500">
                        {t.className} · {campusName(t.campusId)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
