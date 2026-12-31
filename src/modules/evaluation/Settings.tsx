import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Copy, Pencil, Plus, Power, X, ClipboardList } from "lucide-react";
import { useAcademicFilters } from "../navigation/AcademicSelector";
import { enabled, format, numeric, type Workspace, type Book, type Activity } from "./model";
import s from "./evaluation.module.css";

export function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog className={s.dialog} ref={ref} aria-labelledby="evaluation-modal" onClose={close}>
    <div className={s.header}><h2 id="evaluation-modal">{title}</h2>
      <button aria-label="Cerrar" onClick={() => ref.current?.close()}><X size={18} /></button>
    </div>{children}
  </dialog>;
}

type Editor = { task?: Activity; duplicate?: boolean };

function nextCode(book: Book, id: string) {
  const prefix = id === "tp" ? "TP" : id === "ex" ? "EX" : "AC";
  let i = 1;
  while (book.activities.some(task => task.code === prefix + String(i).padStart(2, "0"))) i++;
  return prefix + String(i).padStart(2, "0");
}

export function Settings({ book, keyId, targets, update, quick }: Workspace & {
  quick: boolean;
}) {
  const { year } = useAcademicFilters();
  const [editor, open] = useState<Editor | null>(quick && enabled(book).length ? {} : null);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const task = editor?.task;
  const active = enabled(book);
  const filtered = book.activities.filter(entry => !filter || entry.category === filter);
  const close = () => { open(null); setError(""); };
  const title = editor?.duplicate ? "Duplicar actividad" : task ? "Editar actividad" : "Nueva actividad";

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (field: string) => String(data.get(field) ?? "").trim();
    const name = value("name").replace(/\s+/g, " ");
    const max = active.find(c=>c.id===value("category"))?.max ?? 0;
    const changes: Record<string, Book> = {};
    try {
      if (!name || !max) throw new Error("Escribe el nombre y elige una categoría activa.");
      const category = value("category");
      const edit = task && !editor?.duplicate;
      const recipients = targets.filter(entry => entry.key === keyId || (!edit && data.getAll("targets").includes(entry.key)));
      for (const entry of recipients) {
        const target = entry.book;
        if (!enabled(target).some(c => c.id === category)) throw new Error("Falta esa categoría activa en " + entry.label + ". Copia primero la configuración.");
        if (edit && Object.values(task.scores).some(score => numeric(score) > max)) throw new Error("Hay notas superiores al nuevo máximo.");
        const next: Activity = {
          id: edit ? task.id : crypto.randomUUID(), category, name, max,
          code: edit && task.category === category ? task.code : nextCode(target, category),
          active: edit ? task.active : true, source: value("source"), date: value("date"),
          manual: edit ? task.manual : undefined,
          original: edit ? task.original : undefined, reasons: edit ? task.reasons : undefined,
          scores: edit ? task.scores : {}, published: edit ? task.published : undefined,
        };
        changes[entry.key] = { ...target, activities: edit ?
          target.activities.map(t => t.id === task.id ? next : t) : [...target.activities, next] };
      }
      update(changes,[{action:"Actividades",activity:name,status:title,reason:"Máximo " + max}]);
      setNotice(name + " · Cambios en la simulación.");
      setFilter("");
      close();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Revisa los datos."); }
  }

  function toggle(id: string) {
    const item = book.activities.find(row => row.id === id)!;
    update({ [keyId]: { ...book, activities: book.activities.map(t =>
      t.id === id ? { ...t, active: !t.active } : t) } },[{action:"Actividades", activity:item.name, status:item.active ? "Desactivada" : "Activada"}]);
    setNotice("Se actualizó el libro. Las notas publicadas se conservan.");
  }

  return <>
    <div className={s.bar}>
      <select aria-label="Filtrar categoría" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="">Todas las categorías</option>
        {book.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <button className={s.primary} disabled={!active.length} onClick={() => open({})}>
        <Plus size={18} />Nueva actividad
      </button>
    </div>
    {notice && <p role="status">{notice}</p>}
    <div className={s.card}>
      {filtered.map(entry => {
        const category = book.categories.find(c => c.id === entry.category)!;
        const toggleLabel = entry.active ? "Desactivar" : "Reactivar";
        return <div className={s.row} key={entry.id}>
          <span className={s.symbol} data-kind={category.id}>{entry.code}</span>
          <div className={s.grow}><h3>{entry.name}</h3>
            <p>{[category.name, entry.date.split("-").reverse().join("/"), entry.source].join(" · ")}</p>
          </div>
          <strong>{format(entry.max)} pts</strong>
          <span className={s.badge} data-state={entry.active ? "ok" : "off"}>{entry.active ? "Activa" : "Inactiva"}</span>
          <div className={s.actions}>
            <button aria-label={"Editar " + entry.name} title="Editar" onClick={() => open({task:entry})}><Pencil size={17} /></button>
            <button aria-label={"Duplicar " + entry.name} title="Duplicar sin notas" onClick={() => open({task:entry,duplicate:true})}><Copy size={17} /></button>
            <button aria-label={toggleLabel + " " + entry.name} title={toggleLabel} onClick={() => toggle(entry.id)}><Power size={17} /></button>
          </div>
        </div>;
      })}
      {!filtered.length && <div className={s.empty}><ClipboardList /><h3>Sin actividades en esta selección</h3></div>}
    </div>
    <p>Cada actividad usa el máximo de su categoría para toda la gestión.</p>
    {editor && <Dialog title={title} close={close}>
      <form onSubmit={save} onChange={() => setError("")}>
        <label>Nombre<input name="name" required maxLength={90} defaultValue={editor.duplicate ? task!.name + " (copia)" : task?.name} /></label>
        <label>Categoría<select name="category" required defaultValue={task?.category ?? active[0]?.id}>
          {active.map(c => <option key={c.id} value={c.id}>{c.name} · {c.max} pts</option>)}</select></label>
        <label>Fecha<input name="date" type="date" min={year.slice(-4) + "-01-01"} max={year.slice(-4) + "-12-31"} required defaultValue={task?.date} /></label>
        <label>Origen<select name="source" defaultValue={task?.source}><option>Manual</option><option>Classroom</option></select></label>
        {(!task || editor.duplicate) && targets.length > 1 &&
          <fieldset><legend>Asignar también a</legend>
            {targets.filter(entry => entry.key !== keyId).map(entry =>
              <label key={entry.key}><input type="checkbox" name="targets" value={entry.key} />{entry.label}</label>)}
          </fieldset>}
        {error && <p role="alert">{error}</p>}
        <footer><button type="button" onClick={close}>Cancelar</button><button className={s.primary}>Guardar</button></footer>
      </form>
    </Dialog>}
  </>;
}
