import { useState, type DragEvent, type FormEvent } from "react";
import { ArrowDown, ArrowUp, CheckSquare, Clock, Columns3, GripVertical, Hash, Pencil, Plus, Star, Trash2, Type } from "lucide-react";
import { Badge, Button, Card, EmptyState, Field, Modal, PageHeader, notify } from "../components/ui";
import { addColumn, deleteColumn, moveColumn, reorderColumn, updateColumn, useAppState, type ColumnInput } from "../lib/store";
import { columnTypeLabel } from "../lib/reports";
import { DEFAULT_RATING_OPTIONS } from "../lib/seed";
import type { FieldType, MonitorColumn } from "../lib/types";
import { cn } from "../utils/cn";

const TYPE_META: Record<FieldType, { label: string; desc: string; icon: typeof CheckSquare; tone: "emerald" | "sky" | "amber" | "violet" | "indigo" }> = {
  checkbox: {
    label: "Checkbox / Status Toggle",
    desc: "Cycles ✓ Done → ✗ Issue → N/R → blank. Best for yes/no monitoring points.",
    icon: CheckSquare,
    tone: "emerald",
  },
  time: {
    label: "Time Picker",
    desc: "Time input with a one-tap “Now” stamp. Ideal for Teacher's Arrival Time.",
    icon: Clock,
    tone: "sky",
  },
  number: {
    label: "Number / Score",
    desc: "Numeric marks, scores, fee or fine amounts. Optional maximum for validation.",
    icon: Hash,
    tone: "amber",
  },
  text: {
    label: "Text / Short Note",
    desc: "Free text for Remarks, Parents Complain, Students Complain and similar notes.",
    icon: Type,
    tone: "violet",
  },
  rating: {
    label: "Rating / Grade",
    desc: "Pick from a grade list such as Excellent, Good, Average, Poor.",
    icon: Star,
    tone: "indigo",
  },
};

const TYPE_ORDER: FieldType[] = ["checkbox", "time", "number", "text", "rating"];

function ColumnForm({
  initial,
  onSubmit,
  submitLabel,
}: {
  initial?: MonitorColumn;
  onSubmit: (input: ColumnInput) => void;
  submitLabel: string;
}) {
  const [label, setLabel] = useState(initial?.label ?? "");
  const [type, setType] = useState<FieldType>(initial?.type ?? "checkbox");
  const [options, setOptions] = useState((initial?.options ?? DEFAULT_RATING_OPTIONS).join(", "));
  const [max, setMax] = useState(initial?.max !== undefined ? String(initial.max) : "");
  const [error, setError] = useState("");

  const meta = TYPE_META[type];
  const Icon = meta.icon;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return setError("Column heading is required.");
    if (type === "rating") {
      const list = options.split(",").map((o) => o.trim()).filter(Boolean);
      if (list.length < 2) return setError("Enter at least two grades, separated by commas.");
      onSubmit({ label, type, options: list });
      return;
    }
    if (type === "number") {
      const m = max.trim() === "" ? undefined : Number(max);
      if (m !== undefined && (!Number.isFinite(m) || m <= 0)) return setError("Maximum score must be a positive number.");
      onSubmit({ label, type, max: m });
      return;
    }
    onSubmit({ label, type });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <Field label="Column heading">
        <input className="field" placeholder="e.g. Class Engagement" value={label} onChange={(e) => setLabel(e.target.value)} autoFocus />
      </Field>

      <div>
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">Input field type</span>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {TYPE_ORDER.map((t) => {
            const m = TYPE_META[t];
            const I = m.icon;
            const active = type === t;
            return (
              <button
                type="button"
                key={t}
                onClick={() => setType(t)}
                className={cn(
                  "flex items-start gap-3 rounded-2xl border p-3 text-left transition",
                  active ? "border-indigo-400 bg-white/90 ring-2 ring-indigo-300/60 shadow-md" : "border-white/80 bg-white/50 hover:bg-white/80",
                )}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-700">
                  <I className="h-4.5 w-4.5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900">{m.label}</span>
                  <span className="block text-xs leading-snug text-slate-500">{m.desc}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {type === "rating" && (
        <Field label="Grades (comma separated)" hint="Shown in the dropdown in this order.">
          <input className="field" value={options} onChange={(e) => setOptions(e.target.value)} />
        </Field>
      )}
      {type === "number" && (
        <Field label="Maximum score (optional)" hint="Scores above this are highlighted in red.">
          <input className="field" type="number" min={1} placeholder="e.g. 100" value={max} onChange={(e) => setMax(e.target.value)} />
        </Field>
      )}

      <div className="flex items-center gap-3 rounded-2xl border border-dashed border-indigo-300/70 bg-indigo-50/50 p-3">
        <Icon className="h-4 w-4 text-indigo-600" />
        <span className="text-xs text-slate-600">
          Register input: <b className="text-slate-900">{meta.label}</b>
        </span>
      </div>

      {error && <p className="text-sm text-rose-600">{error}</p>}
      <div className="flex justify-end">
        <Button type="submit" variant="primary">
          <Plus className="h-4 w-4" /> {submitLabel}
        </Button>
      </div>
    </form>
  );
}

function TypeBadge({ type }: { type: FieldType }) {
  const m = TYPE_META[type];
  const I = m.icon;
  return (
    <Badge tone={m.tone}>
      <I className="h-3 w-3" /> {columnTypeLabel({ type } as MonitorColumn)}
    </Badge>
  );
}

export default function Columns() {
  const { columns } = useAppState();
  const [editing, setEditing] = useState<MonitorColumn | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const onDrop = (e: DragEvent, toId: string) => {
    e.preventDefault();
    if (dragId) reorderColumn(dragId, toId);
    setDragId(null);
    setOverId(null);
  };

  const remove = (c: MonitorColumn) => {
    if (window.confirm(`Delete the column “${c.label}”? Its values will be removed from every date.`)) {
      deleteColumn(c.id);
      notify("Column deleted", "info");
    }
  };

  const typeCounts = TYPE_ORDER.map((t) => ({ t, n: columns.filter((c) => c.type === t).length }));

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        icon={<Columns3 className="h-5 w-5" />}
        title="Monitoring Columns"
        subtitle="Design the dynamic register schema. Each column has its own input type that appears in the register and print sheets."
        actions={
          <Badge tone="indigo">
            <Columns3 className="h-3 w-3" /> {columns.length} columns
          </Badge>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Add form */}
        <Card className="xl:col-span-1 xl:sticky xl:top-6 xl:self-start">
          <div className="mb-4 flex items-center gap-2">
            <Plus className="h-4 w-4 text-indigo-600" />
            <h3 className="font-semibold text-slate-900">Add a monitoring column</h3>
          </div>
          <ColumnForm
            key={columns.length}
            submitLabel="Add column"
            onSubmit={(input) => {
              addColumn(input);
              notify(`Column “${input.label.trim()}” added`);
            }}
          />
          <div className="mt-6 border-t border-white/70 pt-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Schema summary</p>
            <div className="flex flex-wrap gap-2">
              {typeCounts.map(({ t, n }) => (
                <Badge key={t} tone={TYPE_META[t].tone}>
                  {columnTypeLabel({ type: t } as MonitorColumn)}: {n}
                </Badge>
              ))}
            </div>
          </div>
        </Card>

        {/* List */}
        <Card className="!p-0 xl:col-span-2">
          <div className="flex items-center justify-between border-b border-white/70 p-4 sm:p-5">
            <h3 className="font-semibold text-slate-900">Register columns (left → right)</h3>
            <span className="text-xs text-slate-500">Drag or use arrows to reorder</span>
          </div>
          {columns.length === 0 ? (
            <EmptyState icon={<Columns3 className="h-6 w-6" />} title="No columns" text="Add your first monitoring column to build the register." />
          ) : (
            <ol className="flex flex-col divide-y divide-white/70">
              {columns.map((c, i) => (
                <li
                  key={c.id}
                  draggable
                  onDragStart={() => setDragId(c.id)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setOverId(c.id);
                  }}
                  onDragLeave={() => setOverId(null)}
                  onDrop={(e) => onDrop(e, c.id)}
                  onDragEnd={() => {
                    setDragId(null);
                    setOverId(null);
                  }}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 transition-colors hover:bg-white/50 sm:px-5",
                    overId === c.id && dragId !== c.id && "bg-indigo-100/70",
                    dragId === c.id && "opacity-50",
                  )}
                >
                  <GripVertical className="hidden h-4 w-4 shrink-0 cursor-grab text-slate-400 sm:block" />
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/80 text-xs font-bold text-slate-700 ring-1 ring-slate-200">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">{c.label}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <TypeBadge type={c.type} />
                      {c.type === "rating" && c.options && (
                        <span className="truncate text-xs text-slate-500">{c.options.join(" · ")}</span>
                      )}
                      {c.type === "number" && (
                        <span className="text-xs text-slate-500">{c.max !== undefined ? `Max ${c.max}` : "No maximum"}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button className="btn btn-ghost btn-sm !px-2" disabled={i === 0} onClick={() => moveColumn(c.id, -1)} title="Move left">
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button className="btn btn-ghost btn-sm !px-2" disabled={i === columns.length - 1} onClick={() => moveColumn(c.id, 1)} title="Move right">
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button className="btn btn-ghost btn-sm !px-2 text-indigo-700" onClick={() => setEditing(c)} title="Edit">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button className="btn btn-ghost btn-sm !px-2 text-rose-600" onClick={() => remove(c)} title="Delete">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit monitoring column" wide>
        {editing && (
          <ColumnForm
            key={editing.id}
            initial={editing}
            submitLabel="Save column"
            onSubmit={(input) => {
              updateColumn(editing.id, input);
              setEditing(null);
              notify("Column updated");
            }}
          />
        )}
      </Modal>
    </div>
  );
}
