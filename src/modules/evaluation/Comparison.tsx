import Link from "next/link";
import { useState } from "react";
import { Search, ChevronRight } from "lucide-react";
import { classroomRows } from "./classroom";
import { columns, enabled, format, invalid, numeric, type Workspace } from "./model";
import { Dialog } from "./Settings";
import s from "./evaluation.module.css";

type Row = ReturnType<typeof classroomRows>[number];
const states = {
  check: ["Revisar", "error"],
  manual: ["Ajuste protegido", "draft"],
  source: ["Sin importar", "draft"],
  pending: ["Pendiente", "draft"],
  same: ["Coincide", "ok"],
} as const;

function compare(row: Row) {
  const { task, person, value, issue, current, original, manual } = row;
  const published = task.published?.scores[person.id] ?? "";
  const mismatch = !issue && (!current || numeric(value) !== numeric(current));
  const changed = !issue && (!original || numeric(value) !== numeric(original));
  const reason = issue || (invalid(current, task.max) ? "Propuesta fuera de escala o inválida" :
    manual && mismatch ? "La nota de Classroom difiere del ajuste manual. Se conserva el ajuste." :
    changed ? "El valor de Classroom todavía no se ha importado." :
    mismatch ? "El libro difiere del original importado." :
    !published || numeric(published) !== numeric(current) ? "La propuesta aún no coincide con una nota verificada." :
    "Classroom, el original importado, el libro y la nota visible coinciden.");
  const status = issue || invalid(current,task.max) ? "check" : manual && mismatch ? "manual" :
    changed ? "source" : mismatch ? "check" :
    !published || numeric(published) !== numeric(current) ? "pending" : "same";
  return { ...row, published, status, reason, key: JSON.stringify([task.id,person.id]) } as const;
}

export function Comparison({ book, students }: Pick<Workspace,"book" | "students">) {
  const [activity,setActivity] = useState("");
  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState("all");
  const [detail,setDetail] = useState("");
  const tasks = enabled(book).flatMap(c => columns(book,c)).filter(t => t.source === "Classroom");
  if (!tasks.length) return <div className={s.empty}><h2>Sin actividades de Classroom</h2>
    <p>La clase seleccionada no tiene actividades vinculadas.</p><Link href="/calificaciones">Ver libro</Link></div>;
  const rows = tasks.filter(t => !activity || t.id === activity)
    .flatMap(task => classroomRows(task,students)).filter(r =>
      (r.person.name + " " + r.code).toLowerCase().includes(query.trim().toLowerCase())).map(compare);
  const visible = rows.filter(r => filter === "all" || r.status === filter);
  const selected = visible.find(r => r.key === detail);
  return <>
    <div className={s.bar}>
      <label className={s.search}><Search size={16}/><input type="search" aria-label="Buscar estudiante"
        placeholder="Nombre o código" value={query} onChange={e => setQuery(e.target.value)}/></label>
      <select aria-label="Actividad" value={activity} onChange={e => setActivity(e.target.value)}>
        <option value="">Todas las actividades</option>
        {tasks.map(t => <option key={t.id} value={t.id}>{t.code} · {t.name}</option>)}
      </select>
    </div>
    <div className={s.actions}>
      <button aria-pressed={filter === "all"} onClick={() => setFilter("all")}>Todas · {rows.length}</button>
      {Object.entries(states).map(([id,[label]]) => <button key={id} aria-pressed={filter === id}
        onClick={() => setFilter(id)}>{label} · {rows.filter(r => r.status === id).length}</button>)}
    </div>
    <p>Solo lectura · Classroom muestra el valor de origen actual. Importada es la última lectura guardada en Notika. Visible es la nota que ve el estudiante.</p>
    {visible.length ? <div className={s.grid} tabIndex={0} role="region" aria-label="Comparación por estudiante y actividad">
      <table className={s.comparison}>
        <thead><tr>{["Estudiante","Actividad","Classroom","Importada","Propuesta","Visible","Estado","Detalle"].map(h =>
          <th scope="col" key={h}>{h}</th>)}</tr></thead>
        <tbody>{visible.map(r => <tr key={r.key}>
          <th scope="row">{r.person.name}<small>{r.code}</small></th>
          <td title={r.task.name}>{r.task.code}<br/><small>/{format(r.task.max)}</small></td>
          <td>{r.value || "—"}</td><td>{r.original || "—"}</td>
          <td className={s.avg}>{r.current || "—"}</td><td>{r.published || "—"}</td>
          <td><span className={s.badge} data-state={states[r.status][1]}>{states[r.status][0]}</span></td>
          <td><button aria-label={"Ver detalle de " + r.person.name + " · " + r.task.code} onClick={() => setDetail(r.key)}>
            Ver <ChevronRight size={15}/></button></td>
        </tr>)}</tbody>
      </table>
    </div> : <div className={s.empty}><h2>Sin resultados</h2><p>{students.length ? "Prueba con otro filtro o actividad." : "Este grupo no tiene estudiantes."}</p></div>}
    {selected && <Dialog title={states[selected.status][0]} close={() => setDetail("")}>
      <h3>{selected.person.name} · {selected.code}</h3>
      <p>{selected.task.code} · {selected.task.name} · Máximo {format(selected.task.max)}</p>
      <p>{selected.reason}</p>
      <div className={s.preview}>
        <p>Classroom <b>{selected.value || "—"}</b></p>
        <p>Última importación <b>{selected.original || "—"}</b></p>
        <p>{selected.manual ? "Ajuste manual" : "Propuesta"} <b>{selected.current || "—"}</b></p>
        <p>Visible para el estudiante <b>{selected.published ? selected.published + " / " + selected.task.published?.max : "Sin calificación"}</b></p>
      </div>
      {selected.manual && <p>Motivo · {selected.task.reasons?.[selected.person.id] || "Sin motivo registrado en la demo"}</p>}
      <footer><Link href="/calificaciones">Ver libro</Link><button onClick={() => setDetail("")}>Cerrar</button></footer>
    </Dialog>}
  </>;
}
