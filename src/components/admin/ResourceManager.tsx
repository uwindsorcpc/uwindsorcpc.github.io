"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";

import { getAdminDb } from "@/lib/supabase/clients";
import { Field, type FormValues } from "./fields";
import { defaultFromForm, defaultToForm, type ResourceDef, type Row } from "./resources";
import { dangerBtn, inputClass, primaryBtn, secondaryBtn } from "./styles";

/** Spreadsheet-safe CSV: quotes every cell and defuses formula injection. */
function toCsv(rows: Row[]): string {
  if (rows.length === 0) return "";
  const cols = Object.keys(rows[0]);
  const cell = (v: unknown) => {
    let t = v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
    return `"${t.replace(/"/g, '""')}"`;
  };
  return [cols.map(cell).join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\r\n");
}

function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}

type Editing = { row: Row | null; values: FormValues; original: string };

/** Table of one resource with search, filter, CSV, and a side panel to add, edit or delete a row. */
export function ResourceManager({ def }: { def: ResourceDef }) {
  const db = getAdminDb();
  const ids = useId();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [saveError, setSaveError] = useState("");
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [toast, setToast] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);

  const toForm = useCallback((row: Row | null) => (def.toForm ? def.toForm(row) : defaultToForm(def.fields, row)), [def]);
  const fromForm = (v: FormValues) => (def.fromForm ? def.fromForm(v) : defaultFromForm(def.fields, v));

  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;
    let q = db.from(def.table).select(def.select);
    for (const o of def.order) q = q.order(o.column, { ascending: o.ascending ?? true });
    q.then(({ data, error }) => {
      if (!active) return;
      setLoadError(error ? error.message : "");
      if (!error) setRows(data as unknown as Row[]);
    });
    return () => {
      active = false;
    };
  }, [db, def, reloadKey]);

  // The "Saved" / "Deleted" note fades after a few seconds.
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Open / close the side panel together with the editing state.
  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (editing && !d.open) d.showModal();
    if (!editing && d.open) d.close();
  }, [editing]);

  const filterOptions = useMemo(() => {
    if (!rows || !def.filter) return [];
    return [...new Set(rows.map(def.filter.value))].filter(Boolean).sort();
  }, [rows, def]);

  const shown = useMemo(() => {
    if (!rows) return [];
    const q = query.trim().toLowerCase();
    return rows.filter(
      (r) => (!filter || def.filter?.value(r) === filter) && (!q || !def.searchText || def.searchText(r).includes(q)),
    );
  }, [rows, query, filter, def]);

  function open(row: Row | null) {
    const values = toForm(row);
    setSaveError("");
    setEditing({ row, values, original: JSON.stringify(values) });
  }

  /** Close the panel, asking first if there are unsaved changes. */
  function close() {
    if (editing && JSON.stringify(editing.values) !== editing.original && !window.confirm("Discard your unsaved changes?")) return;
    setEditing(null);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaveError("");
    let payload: Record<string, unknown>;
    try {
      payload = fromForm(editing.values);
    } catch (err) {
      setSaveError((err as Error).message);
      return;
    }
    setBusy(true);
    const { error } = editing.row
      ? await db.from(def.table).update(payload).eq("id", editing.row.id)
      : await db.from(def.table).insert(Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== null)));
    setBusy(false);
    if (error) {
      setSaveError(error.message);
      return;
    }
    setToast(editing.row ? "Saved." : `Added the ${def.singular}.`);
    setEditing(null);
    reload();
  }

  async function remove() {
    const row = editing?.row;
    if (!row) return;
    if (!window.confirm(`Delete ${def.singular} "${def.describe(row)}"? This can't be undone.`)) return;
    setBusy(true);
    const { error } = await db.from(def.table).delete().eq("id", row.id);
    setBusy(false);
    if (error) {
      setSaveError(`Couldn't delete: ${error.message}`);
      return;
    }
    setToast(`Deleted the ${def.singular}.`);
    setEditing(null);
    reload();
  }

  return (
    <div>
      {/* toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {def.searchText && (
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search…"
            aria-label={`Search ${def.title.toLowerCase()}`}
            className={`${inputClass} mt-0 w-full sm:w-64`}
          />
        )}
        {def.filter && filterOptions.length > 1 && (
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label={`Filter by ${def.filter.label.toLowerCase()}`}
            className={`${inputClass} mt-0 w-auto max-w-[16rem]`}
          >
            <option value="">{`${def.filter.label}: all`}</option>
            {filterOptions.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        )}
        <span className="font-mono text-xs text-muted">
          {rows ? (shown.length === rows.length ? `${rows.length} total` : `${shown.length} of ${rows.length}`) : ""}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {def.actions?.(reload)}
          {def.csv && rows && rows.length > 0 && (
            <button
              type="button"
              onClick={() => download(`${def.table}-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(shown))}
              className={secondaryBtn}
              title="Downloads the rows currently shown"
            >
              Export CSV
            </button>
          )}
          {def.canCreate !== false && (
            <button type="button" onClick={() => open(null)} className={primaryBtn}>
              + New {def.singular}
            </button>
          )}
        </div>
      </div>

      <p role="status" aria-live="polite" className={`mb-3 text-sm text-easy ${toast ? "" : "sr-only"}`}>
        {toast}
      </p>

      {loadError && (
        <p role="alert" className="rounded-lg border border-hard/40 bg-hard/10 p-4 text-sm text-hard">
          Couldn&apos;t load {def.title.toLowerCase()}: {loadError}
        </p>
      )}

      {!rows && !loadError && <p className="font-mono text-sm text-muted">Loading…</p>}

      {rows && shown.length === 0 && (
        <p className="rounded-lg border border-dashed border-border p-6 text-sm text-muted">
          {rows.length === 0 ? "Nothing here yet." : "Nothing matches. Try a different search or filter."}
        </p>
      )}

      {shown.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-2 text-xs text-muted">
              <tr>
                {def.columns.map((c) => (
                  <th key={c.label} scope="col" className="px-4 py-2.5 font-medium whitespace-nowrap">
                    {c.label}
                  </th>
                ))}
                <th scope="col" className="px-4 py-2.5">
                  <span className="sr-only">Edit</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              {shown.map((r) => (
                <tr
                  key={r.id}
                  onClick={(e) => {
                    // Links and buttons inside the row (e.g. "Run event") keep their own behaviour.
                    if (!(e.target as HTMLElement).closest("a, button")) open(r);
                  }}
                  className={`cursor-pointer align-top transition-colors hover:bg-accent-soft/60 ${editing?.row?.id === r.id ? "bg-accent-soft" : ""}`}
                >
                  {def.columns.map((c) => (
                    <td key={c.label} className="px-4 py-2.5">
                      {c.render(r)}
                    </td>
                  ))}
                  <td className="px-4 py-2.5 text-right">
                    <button type="button" onClick={() => open(r)} className="text-xs text-accent underline-offset-4 hover:underline">
                      Edit<span className="sr-only"> {def.describe(r)}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Side panel. A modal <dialog> gives focus handling and Esc for free. */}
      <dialog
        ref={dialogRef}
        aria-labelledby={`${ids}-title`}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) close(); // click on the dimmed backdrop
        }}
        className="m-0 ml-auto h-dvh max-h-none w-full max-w-xl border-l border-border bg-bg p-0 text-fg shadow-2xl backdrop:bg-black/40"
      >
        {editing && (
          <form onSubmit={save} className="flex h-full flex-col">
            <header className="flex items-center justify-between gap-3 border-b border-border px-6 py-4">
              <h2 id={`${ids}-title`} className="text-lg font-semibold">
                {editing.row ? `Edit ${def.singular}` : `New ${def.singular}`}
              </h2>
              <button type="button" onClick={close} aria-label="Close" className="rounded-md px-2 py-1 text-muted hover:bg-surface hover:text-fg">
                ✕
              </button>
            </header>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <div className="grid gap-5 sm:grid-cols-2">
                {def.fields.map((f) => (
                  <div key={f.name} className={f.wide || f.kind === "checkbox" ? "sm:col-span-2" : ""}>
                    <Field
                      def={f}
                      value={editing.values[f.name]}
                      onChange={(v) => setEditing((cur) => cur && { ...cur, values: { ...cur.values, [f.name]: v } })}
                    />
                  </div>
                ))}
              </div>
            </div>
            <footer className="border-t border-border bg-surface px-6 py-4">
              {saveError && (
                <p role="alert" className="mb-3 text-sm text-hard">
                  {saveError}
                </p>
              )}
              <div className="flex items-center gap-3">
                <button type="submit" disabled={busy} className={primaryBtn}>
                  {busy ? "Saving…" : editing.row ? "Save changes" : `Add ${def.singular}`}
                </button>
                <button type="button" onClick={close} className={secondaryBtn}>
                  Cancel
                </button>
                {editing.row && (
                  <button type="button" onClick={remove} disabled={busy} className={`${dangerBtn} ml-auto`}>
                    Delete
                  </button>
                )}
              </div>
            </footer>
          </form>
        )}
      </dialog>
    </div>
  );
}
