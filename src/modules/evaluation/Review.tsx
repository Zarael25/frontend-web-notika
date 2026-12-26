import { useState } from "react";
import { Clock3, Search } from "lucide-react";
import { Dialog } from "./Settings";
import { reviewRows } from "./reviewModel";
import { demoCode } from "../students/directory";
import type { Workspace, Decision } from "./model";
import s from "./evaluation.module.css";

type Row = ReturnType<typeof reviewRows>[number];
function description(row: Row) {
  return row.reason || (row.task.manual?.[row.person.id] ? "Ajuste manual" :
    row.task.source === "Classroom" ? "Importación de Classroom" : "Registro inicial");
}

export function Review({ book, students, keyId, update, admin }: Workspace & { admin: boolean }) {
  const [ids,setIds] = useState<string[]>([]);
  const [query,setQuery] = useState("");
  const [activity,setActivity] = useState("");
  const [filter,setFilter] = useState("Todas");
  const [message,setMessage] = useState("");
  const [confirm,setConfirm] = useState<Decision["action"] | null>(null);
  const changes = reviewRows(book, students);
  const scoped = changes.filter(r => (!activity || r.task.id === activity) &&
    (r.person.name + " " + demoCode(r.person.id)).toLowerCase().includes(query.trim().toLowerCase()));
  const groups = {
    Todas: scoped, Pendientes: scoped.filter(r => !r.approved && !r.issue),
    Aprobadas: scoped.filter(r => r.approved), Observadas: scoped.filter(r => r.issue)
  };
  const rows = groups[filter as keyof typeof groups];
  const selected = rows.filter(r => ids.includes(r.id));
  const ready = rows.filter(r => !r.approved && !r.issue);
  const canApprove = selected.length > 0 && selected.every(r => !r.approved && !r.issue);
  const history = book.decisions ?? [];

  function decide() {
    if (!admin || !confirm || !selected.length || (confirm === "Aprobado" && !canApprove)) return;
    const approvals = { ...book.approvals };
    const time = new Date().toLocaleString("es-BO", { timeZone:"America/La_Paz" });
    const decisions = selected.map(row => {
      if (confirm === "Aprobado") approvals[row.id] = row.revision;
      else delete approvals[row.id];
      return { action: confirm, time, student: row.person.name, code: row.task.code,
        previous: row.previous, value: row.value, original: row.task.original?.[row.person.id], reason: description(row) };
    });
    const activities = confirm === "Aprobado" ? book.activities : book.activities.map(task => {
      const batch = selected.filter(r => r.task === task);
      if (!batch.length) return task;
      const scores = { ...task.scores }, reasons = { ...task.reasons }, manual = { ...task.manual };
      for (const row of batch) {
        const id = row.person.id;
        if (row.previous) scores[id] = row.previous;
        else delete scores[id];
        delete reasons[id];
        delete manual[id];
      }
      return { ...task, scores, reasons, manual };
    });
    update({ [keyId]: { ...book, activities, approvals, decisions: [...decisions,...history] } }, decisions.map(d => ({
      action:"Revisión de nota", status:d.action, activity:d.code, student:d.student, before:d.previous,
      after:d.value, visible:d.previous, original:d.original, reason:d.reason
    })));
    setMessage(confirm === "Aprobado" ? "Aprobaciones registradas: " + selected.length + ". Pendientes de sincronización y verificación." :
      "Rechazos registrados: " + selected.length + ". El libro recuperó los valores definitivos.");
    setIds([]); setConfirm(null);
  }

  return <>
    <div className={s.card}><div className={s.row}>
      <span className={s.symbol} data-kind="tp"><Clock3 /></span>
      <div className={s.grow}><h2>Resumen de las 20:00 · Bolivia</h2>
        <p>Vista previa de Luzmin para esta clase. Sin respuesta del docente, las notas visibles se conservan.</p></div>
      <span className={s.badge} data-state="off">Revisión automática inactiva</span>
    </div></div>
    <div className={s.bar}>
      <label className={s.search}><Search size={16}/><input type="search" placeholder="Nombre o código" aria-label="Buscar estudiante"
        value={query} onChange={e => {setQuery(e.target.value); setIds([]);}} /></label>
      <select aria-label="Actividad" value={activity} onChange={e => {setActivity(e.target.value); setIds([]);}}>
        <option value="">Todas las actividades</option>
        {book.activities.filter(t => t.active).map(t => <option key={t.id} value={t.id}>{t.code} · {t.name}</option>)}
      </select>
    </div>
    <div className={s.actions}>{Object.entries(groups).map(([name,list]) =>
      <button key={name} aria-pressed={filter === name} onClick={() => {setFilter(name); setIds([]);}}>{name} · {list.length}</button>)}</div>
    {message && <p role="status">{message}</p>}
    {admin ? <div className={s.bar}>
      <div className={s.actions}>
        <button disabled={!ready.length} onClick={() => setIds(ready.map(r => r.id))}>Seleccionar pendientes ({ready.length})</button>
        {!!selected.length && <button onClick={() => setIds([])}>Limpiar selección</button>}
      </div>
      <div className={s.actions}>
        <button disabled={!selected.length} onClick={() => setConfirm("Rechazado")}>Rechazar ({selected.length})</button>
        <button className={s.primary} disabled={!canApprove} onClick={() => setConfirm("Aprobado")}>Aprobar ({selected.length})</button>
      </div>
    </div> : <p>Luzmin · Solo el docente puede aprobar o rechazar propuestas.</p>}
    <p>La selección se limita al filtro actual. Corrige las observaciones en el libro antes de aprobar. Si editas una propuesta aprobada, tendrás que revisarla de nuevo.</p>
    {history.length > 0 && <details className={s.card}>
      <summary style={{padding:16,cursor:"pointer"}}>Decisiones de esta sesión · {history.length}</summary>
      <div style={{maxHeight:280,overflow:"auto"}}>{history.map((d,i) => <div className={s.row} key={i}>
        <div className={s.grow}><h3>{d.action} · {d.student} · {d.code}</h3>
          <p>Docente · {d.time} · {d.reason} · Classroom {d.original || "—"}</p></div>
        <strong>{d.previous || "—"} → {d.value || "—"}</strong>
      </div>)}</div>
    </details>}
    {rows.length ? <div className={s.grid} role="region" aria-label="Revisión de propuestas" tabIndex={0}>
      <table className={s.comparison}>
        <thead><tr>{["Estudiante","Actividad","Classroom","Definitiva","Propuesta","Estado"].map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{rows.map(r => <tr key={r.id}>
          <th scope="row"><label>{admin && <input type="checkbox" checked={ids.includes(r.id)}
            aria-label={r.person.name + " · " + r.task.code}
            onChange={e => setIds(e.target.checked ? [...ids,r.id] : ids.filter(id => id !== r.id))} />} {r.person.name}</label>
            <small>{demoCode(r.person.id)}</small></th>
          <td style={{whiteSpace:"normal",minWidth:150}}>{r.task.code} · {r.task.name}<br/><small>{description(r)}</small></td>
          <td>{r.task.original?.[r.person.id] || "—"}</td>
          <td>{r.previous || "—"}</td><td className={s.avg}>{r.value || "—"} / {r.task.max}</td>
          <td><span className={s.badge} data-state={r.issue ? "error" : r.approved ? "ok" : "draft"}>
            {r.issue || (r.approved ? "Aprobada" : "Pendiente")}</span></td>
        </tr>)}</tbody>
      </table>
    </div> : <p className={s.empty}>{changes.length ? "Sin resultados para estos filtros." : "No hay cambios por revisar."}</p>}
    {confirm && admin && <Dialog title={confirm === "Aprobado" ? "Aprobar cambios" : "Rechazar cambios"} close={() => setConfirm(null)}>
      <p>{confirm === "Aprobado" ? "Se aprobarán estas versiones. La nota visible se conserva hasta que Sheets confirme la sincronización." :
        "Se descartarán estas propuestas y se recuperará la última definitiva. Si no existía, la casilla quedará vacía."}</p>
      <div style={{maxHeight:"38vh",overflow:"auto"}}>{selected.map(r => <p key={r.id}>{r.person.name} · {r.task.code} · <b>{r.previous || "—"} → {r.value || "—"} / {r.task.max}</b><br/>{description(r)}</p>)}</div>
      <footer><button onClick={() => setConfirm(null)}>Cancelar</button>
        <button className={s.primary} onClick={decide}>{confirm === "Aprobado" ? "Confirmar aprobación" : "Confirmar rechazo"} ({selected.length})</button></footer>
    </Dialog>}
  </>;
}
