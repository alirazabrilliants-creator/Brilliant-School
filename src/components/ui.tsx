import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { X, CheckCircle2, AlertTriangle, Info } from "lucide-react";
import { cn } from "../utils/cn";

/* ---------------- Glass card ---------------- */

export function Card({
  children,
  className,
  strong = false,
  dark = false,
}: {
  children: ReactNode;
  className?: string;
  strong?: boolean;
  dark?: boolean;
}) {
  return (
    <div className={cn(dark ? "glass-dark" : strong ? "glass glass-strong" : "glass", "p-5 sm:p-6", className)}>
      {children}
    </div>
  );
}

/* ---------------- Buttons ---------------- */

type Variant = "default" | "primary" | "danger" | "ghost" | "success";

export function btnClass(variant: Variant = "default", size: "sm" | "md" = "md", extra?: string) {
  return cn(
    "btn",
    variant === "primary" && "btn-primary",
    variant === "danger" && "btn-danger",
    variant === "ghost" && "btn-ghost",
    variant === "success" && "btn-success",
    size === "sm" && "btn-sm",
    extra,
  );
}

export function Button({
  variant = "default",
  size = "md",
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" }) {
  return <button type="button" className={btnClass(variant, size, className)} {...rest} />;
}

/* ---------------- Page header ---------------- */

export function PageHeader({
  title,
  subtitle,
  actions,
  icon,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-start gap-3">
        {icon && (
          <div className="prism-icon mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white">
            {icon}
          </div>
        )}
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ---------------- Form field ---------------- */

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

/* ---------------- Badge ---------------- */

export function Badge({
  tone = "slate",
  children,
  className,
}: {
  tone?: "slate" | "indigo" | "emerald" | "rose" | "amber" | "sky" | "violet";
  children: ReactNode;
  className?: string;
}) {
  const tones: Record<string, string> = {
    slate: "bg-slate-500/10 text-slate-700 ring-slate-500/20",
    indigo: "bg-indigo-500/10 text-indigo-700 ring-indigo-500/25",
    emerald: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/25",
    rose: "bg-rose-500/10 text-rose-700 ring-rose-500/25",
    amber: "bg-amber-500/15 text-amber-700 ring-amber-500/30",
    sky: "bg-sky-500/10 text-sky-700 ring-sky-500/25",
    violet: "bg-violet-500/10 text-violet-700 ring-violet-500/25",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ---------------- Modal ---------------- */

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-slate-900/30 backdrop-blur-sm" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "glass glass-strong relative z-10 flex max-h-[92vh] w-full flex-col rounded-t-3xl sm:rounded-3xl",
          wide ? "sm:max-w-3xl" : "sm:max-w-lg",
        )}
      >
        <div className="flex items-center justify-between border-b border-white/60 px-5 py-4">
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <button type="button" onClick={onClose} className="btn btn-ghost btn-sm !px-2" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-white/60 px-5 py-4">{footer}</div>}
      </div>
    </div>
  );
}

/* ---------------- Toasts ---------------- */

type ToastItem = { id: number; text: string; tone: "success" | "error" | "info" };
let toastId = 0;
let toastItems: ToastItem[] = [];
const toastListeners = new Set<() => void>();

export function notify(text: string, tone: ToastItem["tone"] = "success") {
  const item = { id: ++toastId, text, tone };
  toastItems = [...toastItems, item];
  toastListeners.forEach((l) => l());
  setTimeout(() => {
    toastItems = toastItems.filter((t) => t.id !== item.id);
    toastListeners.forEach((l) => l());
  }, 3200);
}

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>(toastItems);
  useEffect(() => {
    const l = () => setItems(toastItems);
    toastListeners.add(l);
    return () => {
      toastListeners.delete(l);
    };
  }, []);
  return (
    <div className="no-print pointer-events-none fixed bottom-4 left-1/2 z-[60] flex w-[92vw] max-w-sm -translate-x-1/2 flex-col gap-2">
      {items.map((t) => {
        const Icon = t.tone === "success" ? CheckCircle2 : t.tone === "error" ? AlertTriangle : Info;
        return (
          <div
            key={t.id}
            className="glass glass-strong animate-toast flex items-center gap-3 rounded-2xl px-4 py-3 text-sm text-slate-800"
          >
            <Icon
              className={cn(
                "h-5 w-5 shrink-0",
                t.tone === "success" && "text-emerald-600",
                t.tone === "error" && "text-rose-600",
                t.tone === "info" && "text-sky-600",
              )}
            />
            <span>{t.text}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------- Empty state ---------------- */

export function EmptyState({ icon, title, text }: { icon: ReactNode; title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/60 text-slate-500 ring-1 ring-white/80">
        {icon}
      </div>
      <p className="font-medium text-slate-800">{title}</p>
      {text && <p className="max-w-sm text-sm text-slate-500">{text}</p>}
    </div>
  );
}
