import { useEffect, type ComponentType } from "react";
import { GraduationCap, Loader2 } from "lucide-react";
import { AppShell, navigate, useHashPage, type PageKey } from "./components/Layout";
import { Toaster } from "./components/ui";
import Dashboard from "./pages/Dashboard";
import Register from "./pages/Register";
import Teachers from "./pages/Teachers";
import Columns from "./pages/Columns";
import Print from "./pages/Print";
import Settings from "./pages/Settings";
import { flushSave, initStore, useReady } from "./lib/store";

const PAGES: Record<PageKey, ComponentType> = {
  dashboard: Dashboard,
  register: Register,
  teachers: Teachers,
  columns: Columns,
  print: Print,
  settings: Settings,
};

function LoadingScreen() {
  return (
    <div className="flex min-h-dvh items-center justify-center p-6">
      <div className="glass flex flex-col items-center gap-4 px-10 py-10 text-center">
        <div className="prism-icon flex h-14 w-14 items-center justify-center rounded-2xl text-white">
          <GraduationCap className="h-7 w-7" />
        </div>
        <div>
          <p className="text-lg font-semibold text-slate-900">Teacher Monitoring System</p>
          <p className="mt-1 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading your saved register…
          </p>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const ready = useReady();
  const page = useHashPage();

  useEffect(() => {
    void initStore();
    if (!window.location.hash) navigate("dashboard");

    // Make sure the latest change is written even if the tab closes quickly
    const onHide = () => flushSave();
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);

  if (!ready) {
    return (
      <>
        <LoadingScreen />
        <Toaster />
      </>
    );
  }

  const Page = PAGES[page];
  return (
    <>
      <AppShell page={page}>
        <div key={page} className="animate-fade flex min-w-0 flex-col gap-4">
          <Page />
        </div>
      </AppShell>
      <Toaster />
    </>
  );
}
