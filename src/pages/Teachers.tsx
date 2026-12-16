import { useMemo, useState, type DragEvent } from "react";
import { ArrowDown, ArrowUp, GripVertical, Pencil, Plus, Search, Trash2, Users, Building2, GraduationCap } from "lucide-react";
import { Badge, Button, Card, EmptyState, Field, Modal, PageHeader, notify } from "../components/ui";
import {
  addCampus,
  addTeacher,
  campusUsage,
  deleteCampus,
  deleteTeacher,
  moveCampus,
  moveTeacher,
  renameCampus,
  reorderTeacher,
  updateTeacher,
  useAppState,
} from "../lib/store";
import { distinctClasses } from "../lib/reports";
import type { Teacher } from "../lib/types";
import { cn } from "../utils/cn";

function TeacherForm({
  initial,
  classes,
  campuses,
  onSubmit,
  submitLabel,
}: {
  initial: Omit<Teacher, "id">;
  classes: string[];
  campuses: { id: string; name: string }[];
  onSubmit: (v: Omit<Teacher, "id">) => void;
  submitLabel: string;
}) {
  const [className, setClassName] = useState(initial.className);
  const [campusId, setCampusId] = useState(initial.campusId || campuses[0]?.id || "");
  const [name, setName] = useState(initial.name);
  const [error, setError] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Teacher name is required.");
    if (!className.trim()) return setError("Class / section is required.");
    if (!campusId) return setError("Please choose a campus (add one first).");
    setError("");
    onSubmit({ className: className.trim(), campusId, name: name.trim() });
  };

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
      <Field label="Class / Section" className="lg:col-span-2">
        <input
          className="field"
          list="class-options"
          placeholder="e.g. PG, Nur, One"
          value={className}
          onChange={(e) => setClassName(e.target.value)}
        />
        <datalist id="class-options">
          {classes.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </Field>
      <Field label="Campus" className="lg:col-span-2">
        <select className="field" value={campusId} onChange={(e) => setCampusId(e.target.value)}>
          {campuses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Teacher Name" className="sm:col-span-2 lg:col-span-5">
        <input className="field" placeholder="e.g. Miss Sehrish" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <div className="flex flex-col gap-2 sm:col-span-2 lg:col-span-3">
        <Button type="submit" variant="primary" className="w-full !py-2.5">
          <Plus className="h-4 w-4" /> {submitLabel}
        </Button>
      </div>
      {error && <p className="text-sm text-rose-600 sm:col-span-2 lg:col-span-12">{error}</p>}
    </form>
  );
}

export default function Teachers() {
  const { teachers, campuses } = useAppState();
  const classes = useMemo(() => distinctClasses(teachers), [teachers]);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [newCampus, setNewCampus] = useState("");
  const [campusDraft, setCampusDraft] = useState<Record<string, string>>({});

  const campusName = (id: string) => campuses.find((c) => c.id === id)?.name ?? "—";
  const q = search.trim().toLowerCase();
  const list = teachers.filter(
    (t) => !q || t.name.toLowerCase().includes(q) || t.className.toLowerCase().includes(q) || campusName(t.campusId).toLowerCase().includes(q),
  );

  const onDrop = (e: DragEvent, toId: string) => {
    e.preventDefault();
    if (dragId) reorderTeacher(dragId, toId);
    setDragId(null);
    setOverId(null);
  };

  const handleDelete = (t: Teacher) => {
    if (window.confirm(`Delete ${t.name}? Their monitoring history will also be removed.`)) {
      deleteTeacher(t.id);
      notify(`${t.name} deleted`, "info");
    }
  };

  const handleAddCampus = () => {
    if (!newCampus.trim()) return;
    if (!addCampus(newCampus)) return notify("That campus already exists or is invalid.", "error");
    setNewCampus("");
    notify("Campus added");
  };

  const handleDeleteCampus = (id: string, name: string) => {
    const err = deleteCampus(id);
    if (err) return notify(err, "error");
    notify(`Campus ${name} removed`, "info");
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        icon={<Users className="h-5 w-5" />}
        title="Teachers & Campuses"
        subtitle="Manage the teaching staff list and campus locations. Drag rows or use arrows to reorder the register."
        actions={
          <Badge tone="indigo">
            <Users className="h-3 w-3" /> {teachers.length} teachers
          </Badge>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Teachers (2/3 width on desktop) */}
        <div className="flex min-w-0 flex-col gap-4 xl:col-span-2">
          <Card>
            <div className="mb-4 flex items-center gap-2">
              <Plus className="h-4 w-4 text-indigo-600" />
              <h3 className="font-semibold text-slate-900">Add a teacher</h3>
            </div>
            {campuses.length === 0 ? (
              <p className="text-sm text-amber-700">Add at least one campus (right panel) before adding teachers.</p>
            ) : (
              <TeacherForm
                key={teachers.length}
                initial={{ className: "", campusId: campuses[0]?.id ?? "", name: "" }}
                classes={classes}
                campuses={campuses}
                submitLabel="Add teacher"
                onSubmit={(v) => {
                  addTeacher(v);
                  notify(`${v.name} added to the register`);
                }}
              />
            )}
          </Card>

          <Card className="!p-0">
            <div className="flex flex-col gap-3 border-b border-white/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-indigo-600" />
                <h3 className="font-semibold text-slate-900">Teacher list</h3>
                <span className="text-xs text-slate-500">({list.length} shown)</span>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input className="field pl-9" placeholder="Search name, class or campus…" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
            </div>

            {teachers.length === 0 ? (
              <EmptyState icon={<Users className="h-6 w-6" />} title="No teachers yet" text="Add your first teacher using the form above." />
            ) : list.length === 0 ? (
              <EmptyState icon={<Search className="h-6 w-6" />} title="No matches" text="No teacher matches this search." />
            ) : (
              <div className="scroll-thin overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="bg-white/50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <th className="w-12 px-3 py-2.5 text-center">No.</th>
                      <th className="px-3 py-2.5">Class</th>
                      <th className="px-3 py-2.5">Campus</th>
                      <th className="px-3 py-2.5">Teacher Name</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((t) => {
                      const idx = teachers.findIndex((x) => x.id === t.id);
                      return (
                        <tr
                          key={t.id}
                          draggable
                          onDragStart={() => setDragId(t.id)}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setOverId(t.id);
                          }}
                          onDragLeave={() => setOverId(null)}
                          onDrop={(e) => onDrop(e, t.id)}
                          onDragEnd={() => {
                            setDragId(null);
                            setOverId(null);
                          }}
                          className={cn(
                            "border-t border-white/70 transition-colors hover:bg-white/60",
                            overId === t.id && dragId !== t.id && "bg-indigo-100/70",
                            dragId === t.id && "opacity-50",
                          )}
                        >
                          <td className="px-3 py-2.5 text-center">
                            <div className="flex items-center justify-center gap-1 font-semibold tabular-nums text-slate-700">
                              <GripVertical className="h-4 w-4 cursor-grab text-slate-400" />
                              {idx + 1}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge tone="indigo">{t.className}</Badge>
                          </td>
                          <td className="px-3 py-2.5 text-slate-700">{campusName(t.campusId)}</td>
                          <td className="px-3 py-2.5 font-medium text-slate-900">{t.name}</td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center justify-end gap-1">
                              <button className="btn btn-ghost btn-sm !px-2" title="Move up" disabled={idx === 0} onClick={() => moveTeacher(t.id, -1)}>
                                <ArrowUp className="h-4 w-4" />
                              </button>
                              <button
                                className="btn btn-ghost btn-sm !px-2"
                                title="Move down"
                                disabled={idx === teachers.length - 1}
                                onClick={() => moveTeacher(t.id, 1)}
                              >
                                <ArrowDown className="h-4 w-4" />
                              </button>
                              <button className="btn btn-ghost btn-sm !px-2 text-indigo-700" title="Edit" onClick={() => setEditing(t)}>
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button className="btn btn-ghost btn-sm !px-2 text-rose-600" title="Delete" onClick={() => handleDelete(t)}>
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        {/* Campuses */}
        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <div className="mb-4 flex items-center gap-2">
              <Building2 className="h-4 w-4 text-indigo-600" />
              <h3 className="font-semibold text-slate-900">Campuses</h3>
            </div>
            <form
              className="mb-4 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                handleAddCampus();
              }}
            >
              <input className="field" placeholder="New campus code, e.g. S.C" value={newCampus} onChange={(e) => setNewCampus(e.target.value)} />
              <Button type="submit" variant="primary">
                <Plus className="h-4 w-4" /> Add
              </Button>
            </form>

            <ul className="flex flex-col gap-2">
              {campuses.map((c, i) => {
                const used = campusUsage(c.id);
                const draft = campusDraft[c.id] ?? c.name;
                return (
                  <li key={c.id} className="flex flex-col gap-2 rounded-2xl border border-white/80 bg-white/55 p-3 shadow-sm sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-xs font-bold text-indigo-700">
                        {i + 1}
                      </span>
                      <input
                        className="field field-sm font-semibold"
                        value={draft}
                        onChange={(e) => setCampusDraft({ ...campusDraft, [c.id]: e.target.value })}
                        onBlur={() => {
                          if (draft.trim() && draft.trim() !== c.name) renameCampus(c.id, draft);
                          setCampusDraft((d) => {
                            const { [c.id]: _x, ...rest } = d;
                            return rest;
                          });
                        }}
                        aria-label={`Rename campus ${c.name}`}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 sm:justify-end">
                      <span className="text-[11px] text-slate-500">{used} teacher{used === 1 ? "" : "s"}</span>
                      <div className="flex items-center gap-1">
                        <button className="btn btn-ghost btn-sm !px-2" disabled={i === 0} onClick={() => moveCampus(c.id, -1)} title="Move up">
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button className="btn btn-ghost btn-sm !px-2" disabled={i === campuses.length - 1} onClick={() => moveCampus(c.id, 1)} title="Move down">
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button className="btn btn-ghost btn-sm !px-2 text-rose-600" onClick={() => handleDeleteCampus(c.id, c.name)} title="Delete campus">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
              {campuses.length === 0 && <li className="text-sm text-slate-500">No campuses. Add one above.</li>}
            </ul>
            <p className="mt-3 text-xs text-slate-500">A campus can only be deleted when no teacher is assigned to it.</p>
          </Card>
        </div>
      </div>

      {/* Edit modal */}
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit teacher">
        {editing && (
          <TeacherForm
            key={editing.id}
            initial={{ className: editing.className, campusId: editing.campusId, name: editing.name }}
            classes={classes}
            campuses={campuses}
            submitLabel="Save changes"
            onSubmit={(v) => {
              updateTeacher(editing.id, v);
              setEditing(null);
              notify("Teacher updated");
            }}
          />
        )}
      </Modal>
    </div>
  );
}
