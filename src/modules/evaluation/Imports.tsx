import { useState } from "react";
import Link from "next/link";
import { Download, GraduationCap, Search } from "lucide-react";
import { classroomRows, labels, tones } from "./classroom";
import { columns, enabled, format, type Workspace } from "./model";
import { Dialog } from "./Settings";
import s from "./evaluation.module.css";

export function Imports({ book, keyId, students, update, admin }: Workspace & { admin: boolean }) {
  const tasks = enabled(book).flatMap(c => columns(book,c)).filter(t => t.source === "Classroom");
  const [id, setId] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [confirm, setConfirm] = useState(false);
  const [result, setResult] = useState("");
  const task = tasks.find(t => t.id === id) ?? tasks[0];
  if (!task) return <div className={s.empty}><h2>Sin actividades de Classroom</h2>
    <p>{admin ? "Selecciona otra clase o asigna el origen Classroom a una actividad activa." : "El docente puede configurar las actividades de esta clase."}</p>
    {admin ? <Link href="/actividades">Revisar actividades</Link> : <Link href="/dashboard">Volver al inicio</Link>}</div>;

  const rows = classroomRows(task, students);
  const pending = rows.filter(r => !r.issue && r.original !== r.value);
  const visible = rows.filter(r => (filter === "all" || filter === r.state) &&
    (r.person.name + " " + r.code).toLowerCase().includes(query.trim().toLowerCase()));
  const proposals = pending.filter(r => !r.manual && r.current !== r.value).length;

  function apply() {
    if (!admin || !pending.length) return;
    const original = { ...task.original };
    const scores = { ...task.scores };
    for (const row of pending) {
      original[row.person.id] = row.value;
      if (!row.manual) scores[row.person.id] = row.value;
    }
    update({ [keyId]: { ...book, activities: book.activities.map(t => t === task ? { ...t, original, scores } : t) } }, pending.map(row => ({
      action:"Importación de Classroom", status:row.manual ? "Ajuste protegido" : "Importada",
      activity:task.code + " · " + task.name, student:row.person.name, before:row.original, after:row.value,
      reason:row.manual ? "Se conserva la propuesta manual de " + (row.current || "—") : "Actualización del original",
      visible:task.published?.scores[row.person.id] ?? ""
    })));
    setResult("Simulación completada · Originales actualizados: " + pending.length +
      " · Propuestas modificadas: " + proposals + ". Las notas visibles siguen iguales.");
    setConfirm(false);
    setFilter("all");
    setQuery("");
  }

  return <>
    <div className={s.card}><div className={s.row}>
      <span className={s.symbol} data-kind="tp"><GraduationCap /></span>
      <div className={s.grow}><h3>Google Classroom · Solo lectura</h3>
        <p>Vista previa con datos ficticios. Las actividades se toman de la clase y el trimestre seleccionados.</p></div>
      <select aria-label="Actividad de Classroom" value={task.id} onChange={e => {
        setId(e.target.value); setQuery(""); setFilter("all"); setResult("");
      }}>{tasks.map(t => <option key={t.id} value={t.id}>{t.code} · {t.name} / {format(t.max)}</option>)}</select>
    </div></div>
    {result && <p role="status">{result}</p>}
    <div className={s.bar}><h2>Vista previa · {rows.length} estudiantes</h2>
      {admin ? <button className={s.primary} disabled={!pending.length} onClick={() => setConfirm(true)}>
        <Download size={16}/>Simular importación ({pending.length})</button> : <p>Luzmin · Consulta de diferencias</p>}
    </div>
    <p>Se actualiza el original de Classroom. Los ajustes manuales se conservan, incluso si el original cambia. Las filas omitidas quedan fuera del lote.</p>
    <div className={s.bar}>
      <div className={s.actions}>
        <button aria-pressed={filter === "all"} onClick={() => setFilter("all")}>Todos</button>
        {Object.entries(labels).map(([key,label]) => <button key={key} aria-pressed={filter === key}
          onClick={() => setFilter(key)}>{label} · {rows.filter(r => r.state === key).length}</button>)}
      </div>
      <label className={s.search}><Search size={16}/><input type="search" value={query} placeholder="Nombre o código"
        aria-label="Buscar estudiante" onChange={e => setQuery(e.target.value)}/></label>
    </div>
    <div className={s.card}>
      {visible.map(r => <div key={r.person.id} className={s.row}>
        <div className={s.grow}><h3>{r.person.name}</h3><p>{r.code} · {r.issue || (r.manual ? "Ajuste manual" : "Vínculo de ejemplo")}</p></div>
        <div className={s.grow}><p>Original → Classroom</p><strong>{r.original || "—"} → {r.value || "—"}</strong></div>
        <div className={s.grow}><p>Propuesta tras importar</p><strong>{(!r.issue && !r.manual ? r.value : r.current) || "—"}</strong></div>
        <span className={s.badge} data-state={tones[r.state]}>{labels[r.state]}</span>
      </div>)}
      {!visible.length && <p className={s.empty}>{rows.length ? "Sin coincidencias" : "Sin estudiantes en este grupo"}</p>}
    </div>
    {confirm && <Dialog title="Revisar importación" close={() => setConfirm(false)}>
      <h3>{task.code} · {task.name}</h3>
      <p>El lote incluye toda la actividad, aunque hayas filtrado la vista.</p>
      <p>Originales por actualizar · {pending.length}</p><p>Propuestas por modificar · {proposals}</p>
      <p>Ajustes protegidos con nuevo original · {pending.filter(r => r.manual).length}</p>
      <p>Esta prueba solo actualiza el libro local. No escribe en Google, publica notas ni envía avisos.</p>
      <footer><button onClick={() => setConfirm(false)}>Cancelar</button>
        <button className={s.primary} onClick={apply}>Importar en la demo</button></footer>
    </Dialog>}
  </>;
}

