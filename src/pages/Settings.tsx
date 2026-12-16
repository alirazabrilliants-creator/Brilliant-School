import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  HardDriveDownload,
  ImagePlus,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  Save,
  Settings as SettingsIcon,
  ShieldCheck,
  Trash2,
  Upload,
  MessageCircle,
} from "lucide-react";
import { Badge, Button, Card, Field, PageHeader, notify } from "../components/ui";
import { exportBackup, importBackup, resetToDefaults, updateSettings, useAppState, useSaveStatus } from "../lib/store";
import { getStorageMode } from "../lib/storage";
import { historyRows, registerRows } from "../lib/reports";
import type { Settings as SettingsT } from "../lib/types";
import { downloadFile, formatLongDate, resizeImageToDataURL, toCSV, toExcelHTML, todayISO } from "../lib/utils";

const TEXT_FIELDS: { key: keyof SettingsT; label: string; hint?: string; long?: boolean; icon?: typeof Phone }[] = [
  { key: "schoolName", label: "School name" },
  { key: "subtitle", label: "Tagline / sub-title", hint: "Printed under the school name." },
  { key: "reportTitle", label: "Register title", hint: "Main heading of printed registers." },
  { key: "headerNote", label: "Header note", hint: "Short instruction printed in the header." },
  { key: "rules", label: "Register rules", hint: 'Printed in the header of every page, e.g. "Over-writing and erasing are not allowed."' },
  { key: "footerNote", label: "Footer note", hint: "Printed at the bottom of every page." },
  { key: "address", label: "Address", icon: MapPin, long: true },
  { key: "phone", label: "Phone", icon: Phone },
  { key: "whatsapp", label: "WhatsApp", icon: MessageCircle },
  { key: "email", label: "Email", icon: Mail },
];

export default function Settings() {
  const state = useAppState();
  const { settings, selectedDate, teachers, columns, entries } = state;
  const { lastSavedAt } = useSaveStatus();
  const [draft, setDraft] = useState<SettingsT>(settings);
  const [savedFlash, setSavedFlash] = useState(false);
  const [uploading, setUploading] = useState(false);
  const logoInput = useRef<HTMLInputElement>(null);
  const backupInput = useRef<HTMLInputElement>(null);

  // Keep the form in sync when settings change from elsewhere (import, reset, logo)
  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);

  const save = () => {
    updateSettings(draft);
    setSavedFlash(true);
    notify("School settings saved");
    setTimeout(() => setSavedFlash(false), 1800);
  };

  const onLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) return notify("Logo is too large (max 15 MB).", "error");
    setUploading(true);
    try {
      const dataUrl = await resizeImageToDataURL(file, 480);
      updateSettings({ logo: dataUrl });
      setDraft((d) => ({ ...d, logo: dataUrl }));
      notify("School logo saved");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not process the logo.", "error");
    } finally {
      setUploading(false);
    }
  };

  const removeLogo = () => {
    updateSettings({ logo: "" });
    setDraft((d) => ({ ...d, logo: "" }));
    notify("Logo removed", "info");
  };

  const onBackupFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      if (!window.confirm("Restore this backup? This replaces ALL current data on this device.")) return;
      importBackup(text);
      notify("Backup restored successfully");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Invalid backup file.", "error");
    }
  };

  const exportJSON = () => {
    downloadFile(`school-monitoring-backup-${todayISO()}.json`, exportBackup(), "application/json");
    notify("Full backup downloaded");
  };

  const exportDayCSV = () => {
    downloadFile(`register-${selectedDate}.csv`, toCSV(registerRows(state, selectedDate)), "text/csv");
    notify("Daily register CSV downloaded");
  };

  const exportDayXLS = () => {
    downloadFile(
      `register-${selectedDate}.xls`,
      toExcelHTML(`Register ${selectedDate}`, registerRows(state, selectedDate)),
      "application/vnd.ms-excel",
    );
    notify("Daily register Excel downloaded");
  };

  const exportHistoryCSV = () => {
    downloadFile("monitoring-history-all-dates.csv", toCSV(historyRows(state)), "text/csv");
    notify("Full history CSV downloaded");
  };

  const exportHistoryXLS = () => {
    downloadFile("monitoring-history-all-dates.xls", toExcelHTML("Monitoring history", historyRows(state)), "application/vnd.ms-excel");
    notify("Full history Excel downloaded");
  };

  const doReset = () => {
    if (!window.confirm("Reset everything to the original register (31 teachers, 4 campuses, default columns)? All entries will be deleted.")) return;
    if (!window.confirm("Are you absolutely sure? This cannot be undone unless you have a backup.")) return;
    resetToDefaults();
    notify("Data reset to defaults", "info");
  };

  const totalEntries = Object.values(entries).reduce((a, day) => a + Object.keys(day).length, 0);
  const storageMode = getStorageMode();

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        icon={<SettingsIcon className="h-5 w-5" />}
        title="School Branding & Settings"
        subtitle="Logo, school identity, register header/footer text and contact details — printed on every page."
        actions={
          <Button variant="primary" onClick={save} disabled={!dirty}>
            <Save className="h-4 w-4" /> {savedFlash ? "Saved ✓" : dirty ? "Save changes" : "All changes saved"}
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Logo */}
        <Card className="flex flex-col gap-4">
          <h3 className="font-semibold text-slate-900">School logo</h3>
          <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-2xl border border-dashed border-indigo-300/80 bg-white/60">
            {settings.logo ? (
              <img src={settings.logo} alt="School logo preview" className="max-h-full max-w-full object-contain p-4" />
            ) : (
              <div className="flex flex-col items-center gap-2 text-center text-slate-500">
                <ImagePlus className="h-8 w-8 text-indigo-500" />
                <span className="text-sm">No logo uploaded</span>
                <span className="text-xs">PNG, JPG or SVG</span>
              </div>
            )}
          </div>
          <input ref={logoInput} type="file" accept="image/*" className="hidden" onChange={onLogo} />
          <div className="grid grid-cols-2 gap-2">
            <Button variant="primary" onClick={() => logoInput.current?.click()} disabled={uploading}>
              <Upload className="h-4 w-4" /> {uploading ? "Processing…" : settings.logo ? "Change" : "Upload"}
            </Button>
            <Button variant="danger" onClick={removeLogo} disabled={!settings.logo}>
              <Trash2 className="h-4 w-4" /> Remove
            </Button>
          </div>
          <p className="text-xs leading-relaxed text-slate-500">
            The logo is resized and stored inside this browser's database. It appears in the app sidebar and on every printed page.
          </p>
        </Card>

        {/* Details form */}
        <Card className="xl:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="font-semibold text-slate-900">School details & contact us</h3>
            {dirty ? <Badge tone="amber">Unsaved changes</Badge> : <Badge tone="emerald">Up to date</Badge>}
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {TEXT_FIELDS.map((f) => {
              const Icon = f.icon;
              const value = draft[f.key] as string;
              const input = f.long ? (
                <textarea
                  rows={2}
                  className="field resize-y"
                  value={value}
                  onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                />
              ) : (
                <div className="relative">
                  {Icon && <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-500" />}
                  <input
                    className={Icon ? "field pl-9" : "field"}
                    value={value}
                    onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                  />
                </div>
              );
              return (
                <Field key={f.key} label={f.label} hint={f.hint} className={f.long || f.key === "rules" || f.key === "headerNote" ? "md:col-span-2" : ""}>
                  {input}
                </Field>
              );
            })}
          </div>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button onClick={() => setDraft(settings)} disabled={!dirty}>
              <RotateCcw className="h-4 w-4" /> Discard
            </Button>
            <Button variant="primary" onClick={save} disabled={!dirty}>
              <Save className="h-4 w-4" /> Save details
            </Button>
          </div>
        </Card>

        {/* Data & backup */}
        <Card className="xl:col-span-3">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-indigo-600" />
              <h3 className="font-semibold text-slate-900">Data, backup & export</h3>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge tone="emerald">
                <ShieldCheck className="h-3 w-3" /> Auto-saved · {storageMode === "indexeddb" ? "IndexedDB" : storageMode === "localstorage" ? "localStorage" : "memory"}
              </Badge>
              {lastSavedAt && <Badge tone="slate">Last saved {new Date(lastSavedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</Badge>}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="flex flex-col gap-3 rounded-2xl border border-white/80 bg-white/50 p-4">
              <p className="text-sm font-semibold text-slate-900">Full backup</p>
              <p className="text-xs text-slate-500">
                Download everything (teachers, campuses, columns, all daily entries, logo and settings) as one JSON file. Restore it on any device.
              </p>
              <input ref={backupInput} type="file" accept="application/json,.json" className="hidden" onChange={onBackupFile} />
              <div className="mt-auto grid grid-cols-2 gap-2">
                <Button onClick={exportJSON}>
                  <FileJson className="h-4 w-4" /> Export JSON
                </Button>
                <Button onClick={() => backupInput.current?.click()}>
                  <Upload className="h-4 w-4" /> Import JSON
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-white/80 bg-white/50 p-4">
              <p className="text-sm font-semibold text-slate-900">Export register</p>
              <p className="text-xs text-slate-500">
                Daily register for <b>{formatLongDate(selectedDate)}</b> as CSV or Excel-ready spreadsheet.
              </p>
              <div className="mt-auto grid grid-cols-2 gap-2">
                <Button onClick={exportDayCSV} disabled={!teachers.length}>
                  <Download className="h-4 w-4" /> CSV
                </Button>
                <Button onClick={exportDayXLS} disabled={!teachers.length}>
                  <FileSpreadsheet className="h-4 w-4" /> Excel
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-white/80 bg-white/50 p-4">
              <p className="text-sm font-semibold text-slate-900">Full history</p>
              <p className="text-xs text-slate-500">
                All {Object.keys(entries).length} recorded day(s) in long format ({totalEntries} teacher rows) — ideal for analysis in Excel.
              </p>
              <div className="mt-auto grid grid-cols-2 gap-2">
                <Button onClick={exportHistoryCSV}>
                  <Download className="h-4 w-4" /> CSV
                </Button>
                <Button onClick={exportHistoryXLS}>
                  <FileSpreadsheet className="h-4 w-4" /> Excel
                </Button>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-rose-200/70 bg-rose-50/50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <HardDriveDownload className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <p className="text-sm font-semibold text-rose-800">Danger zone</p>
                <p className="text-xs text-rose-700/80">
                  Current data: {teachers.length} teachers · {columns.length} columns · {Object.keys(entries).length} day(s). Export a backup before resetting.
                </p>
              </div>
            </div>
            <Button variant="danger" onClick={doReset}>
              <RotateCcw className="h-4 w-4" /> Reset to original register
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
