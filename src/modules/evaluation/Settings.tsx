import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Copy, Pencil, Plus, Power, X, Layers, ClipboardList } from "lucide-react";
import { useAcademicFilters } from "../navigation/AcademicSelector";
import { normalizeName } from "../subjects/catalog";
import { columns, enabled, format, maximum, numeric, type Workspace, type Book, type Activity, type Category } from "./model";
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

type Editor = { kind: "category" | "task" | "copy"; category?: Category; task?: Activity; duplicate?: boolean };

function copyCategories(book: Book, categories: Category[]) {
  const extras = book.categories.filter(c => !categories.some(entry => entry.id === c.id));
  if (extras.some(c => categories.some(entry => normalizeName(entry.name) === normalizeName(c.name)))) {
    throw new Error("Hay categorías con el mismo nombre y distinto identificador. Revisa la configuración del destino.");
  }
  return { ...book, categories: [...categories, ...extras.map(c => ({ ...c, active: false }))], averages: {} };
}

function nextCode(book: Book, id: string) {
  const prefix = id === "tp" ? "TP" : id === "ex" ? "EX" : "AC";
  let i = 1;
  while (book.activities.some(task => task.code === prefix + String(i).padStart(2, "0"))) i++;
  return prefix + String(i).padStart(2, "0");
}

export function Settings({ book, keyId, targets, history, update, mode, quick }: Workspace & {
  mode: "categorias" | "actividades"; quick: boolean;
}) {
  const { year } = useAcademicFilters();
  const categories = mode === "categorias";
  const [editor, open] = useState<Editor | null>(quick && !categories && enabled(book).length ? { kind: "task" } : null);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const task = editor?.task;
  const cat = editor?.category;
  const copying = editor?.kind === "copy";
  const active = enabled(book);
  const filtered = book.activities.filter(entry => !filter || entry.category === filter);
  const close = () => { open(null); setError(""); };
  const title = copying ? "Copiar configuración" : categories ? cat ? "Editar categoría" : "Nueva categoría" :
    editor?.duplicate ? "Duplicar actividad" : task ? "Editar actividad" : "Nueva actividad";

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (field: string) => String(data.get(field) ?? "").trim();
    const name = value("name").replace(/\s+/g, " ");
    const max = numeric(value("max"));
    const changes: Record<string, Book> = {};
    try {
      if (copying) {
        const source = history.find(entry => entry.key === value("source"))?.book ?? book;
        const recipients = targets.filter(entry => data.getAll("targets").includes(entry.key));
        if (!recipients.length || (source === book && recipients.every(entry => entry.key === keyId))) {
          throw new Error("Elige otro grupo de destino o una gestión anterior.");
        }
        for (const entry of recipients) {
          if (source !== book || entry.key !== keyId) changes[entry.key] = copyCategories(entry.book, source.categories);
        }
      } else {
        if (!name || !Number.isFinite(max) || max <= 0) throw new Error("Escribe un nombre y un máximo mayor que cero.");
        if (categories) {
          if (book.categories.some(c => c.id !== cat?.id && normalizeName(c.name) === normalizeName(name))) {
            throw new Error("Ya existe una categoría con este nombre.");
          }
          const next = { id: cat?.id ?? crypto.randomUUID(), name, max, active: cat?.active ?? true };
          changes[keyId] = { ...book, categories: cat ? book.categories.map(c => c.id === cat.id ? next : c) : [...book.categories, next],
            averages: cat && cat.max !== max ? {} : book.averages };
        } else {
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
        }
      }
      update(changes,[{action:categories || copying ? "Categorías" : "Actividades", activity:copying ? "Ponderaciones" : name,
        status:copying ? "Copia aplicada" : title, reason:copying ? undefined : "Máximo " + max}]);
      setNotice(copying ? "Configuración aplicada a los grupos seleccionados." : name + " · Cambios en la simulación.");
      setFilter("");
      close();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Revisa los datos."); }
  }

  function toggle(id: string) {
    const item = (categories ? book.categories : book.activities).find(row => row.id === id)!;
    update({ [keyId]: categories ? { ...book, averages: {}, categories: book.categories.map(c =>
      c.id === id ? { ...c, active: !c.active } : c) } : { ...book, activities: book.activities.map(t =>
      t.id === id ? { ...t, active: !t.active } : t) } },[{action:categories ? "Categorías" : "Actividades", activity:item.name, status:item.active ? "Desactivada" : "Activada"}]);
    setNotice(categories ? "Se actualizó el subtotal. Los promedios vuelven a estar ocultos." : "Se actualizó el libro. Las notas publicadas se conservan.");
  }

  return <>
    <div className={s.bar}>
      {categories ? <div><h2>Subtotal · {format(maximum(active))} puntos</h2><p>{active.length} categorías activas</p></div> :
        <select aria-label="Filtrar categoría" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">Todas las categorías</option>
          {book.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>}
      <div className={s.actions}>
        {categories && (history.length > 0 || targets.length > 1) && <button onClick={() => open({ kind: "copy" })}><Copy size={16} />Copiar configuración</button>}
        <button className={s.primary} disabled={!categories && !active.length} onClick={() => open({ kind: categories ? "category" : "task" })}>
          <Plus size={18} />{categories ? "Nueva categoría" : "Nueva actividad"}
        </button>
      </div>
    </div>
    {notice && <p role="status">{notice}</p>}
    <div className={s.card}>
      {categories && <div className={s.stripe}>{active.map(c => <span key={c.id} data-kind={c.id} style={{ flex: c.max }} />)}</div>}
      {(categories ? book.categories : filtered).map(entry => {
        const activity = categories ? undefined : filtered.find(t => t.id === entry.id);
        const category = activity ? book.categories.find(c => c.id === activity.category)! : entry;
        const toggleLabel = entry.active ? "Desactivar" : "Reactivar";
        return <div className={s.row} key={entry.id}>
          <span className={s.symbol} data-kind={category.id}>{activity ? activity.code : <Layers size={22} />}</span>
          <div className={s.grow}><h3>{entry.name}</h3>
            <p>{activity ? [category.name, activity.date.split("-").reverse().join("/"), activity.source].join(" · ") :
              columns(book, entry).length + " actividades activas"}</p>
          </div>
          <strong>{format(entry.max)} pts</strong>
          <span className={s.badge} data-state={entry.active && category.active ? "ok" : "off"}>
            {!entry.active ? "Inactiva" : !category.active ? "Categoría inactiva" : "Activa"}
          </span>
          <div className={s.actions}>
            <button aria-label={"Editar " + entry.name} title="Editar" onClick={() => open(activity ? { kind: "task", task: activity } : { kind: "category", category: entry })}><Pencil size={17} /></button>
            {activity && <button aria-label={"Duplicar " + entry.name} title="Duplicar sin notas" onClick={() => open({ kind: "task", task: activity, duplicate: true })}><Copy size={17} /></button>}
            <button aria-label={toggleLabel + " " + entry.name} title={toggleLabel} onClick={() => toggle(entry.id)}><Power size={17} /></button>
          </div>
        </div>;
      })}
      {!categories && !filtered.length && <div className={s.empty}><ClipboardList /><h3>{active.length ? "Sin actividades en esta selección" : "Activa una categoría para crear actividades"}</h3></div>}
    </div>
    <p>{categories ? "Los máximos corresponden a esta clase y trimestre. El subtotal no representa la nota final." :
      "Cada actividad activa ocupa una columna del libro. Elige Classroom para probar la importación de notas."}</p>
    {editor && <Dialog title={title} close={close}>
      <form onSubmit={save} onChange={() => setError("")}>
        {copying ? <>
          <label>Origen<select name="source"><option value="">Clase actual</option>{history.map(entry =>
            <option key={entry.key} value={entry.key}>{entry.label}</option>)}</select></label>
          <p>Se copian las categorías del mismo trimestre. Las categorías adicionales quedan inactivas y los promedios se ocultan. Las notas se conservan.</p>
        </> : <>
          <label>Nombre<input name="name" required maxLength={90} defaultValue={editor.duplicate ? task!.name + " (copia)" : task?.name ?? cat?.name} /></label>
          {!categories && <label>Categoría<select name="category" required defaultValue={task?.category ?? active[0]?.id}>
            {task && !active.some(c => c.id === task.category) && <option value="">Elige una categoría activa</option>}
            {active.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
          <label>Puntaje máximo<input type="number" name="max" step="0.01" min="0.01" required defaultValue={cat?.max ?? task?.max ?? (categories ? undefined : 100)} /></label>
          {!categories && <>
            <label>Fecha<input name="date" type="date" min={year.slice(-4) + "-01-01"} max={year.slice(-4) + "-12-31"} required defaultValue={task?.date} /></label>
            <label>Origen<select name="source" defaultValue={task?.source}><option>Manual</option><option>Classroom</option></select></label>
          </>}
        </>}
        {(copying || (!categories && (!task || editor.duplicate) && targets.length > 1)) &&
          <fieldset><legend>{copying ? "Aplicar a" : "Asignar también a"}</legend>
            {targets.filter(entry => copying || entry.key !== keyId).map(entry =>
              <label key={entry.key}><input type="checkbox" name="targets" value={entry.key} />{entry.label}</label>)}
          </fieldset>}
        {error && <p role="alert">{error}</p>}
        <footer><button type="button" onClick={close}>Cancelar</button><button className={s.primary}>{copying ? "Aplicar configuración" : "Guardar"}</button></footer>
      </form>
    </Dialog>}
  </>;
}
