import { useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { normalizeName } from "../subjects/catalog";
import { average, columns, enabled, format, invalid, maximum, type Activity, type AuditChange, type Workspace } from "./model";
import s from "./evaluation.module.css";

export function Gradebook({ book, students, update, keyId, pending, editable }: Workspace & { pending: boolean; editable: boolean }) {
  const [search, setSearch] = useState("");
  const [onlyPending, setOnlyPending] = useState(pending);
  const [editing, setEditing] = useState("");
  const [error, setError] = useState("");
  const [focus, setFocus] = useState({ task: "", person: "" });
  const selected = book.activities.find(t => t.id === focus.task);
  const personId = focus.person;
  const edit = useRef("");
  const table = useRef<HTMLTableElement>(null);
  const categories = enabled(book);
  const tasks = categories.flatMap(c => columns(book, c));
  const rows = students.filter(person => normalizeName(person.name).includes(normalizeName(search)) &&
    (!onlyPending || person.id === editing || tasks.some(task => !task.scores[person.id] || invalid(task.scores[person.id], task.max))));
  const invalidCount = tasks.reduce((sum, task) => sum + Object.values(task.scores).filter(v => invalid(v, task.max)).length, 0);
  const pendingCount = students.reduce((sum, person) => sum + tasks.filter(t => !t.scores[person.id]).length, 0);

  function write(row: number, col: number, matrix: string[][]) {
    if (!editable) return;
    if (row + matrix.length > rows.length || matrix.some(line => col + line.length > tasks.length)) {
      setError("El rango supera las filas o columnas visibles. No se pegó ningún valor.");
      return;
    }
    const events: AuditChange[] = [];
    const changes = new Map<string, Activity>();
    matrix.forEach((line, y) => line.forEach((value, x) => {
      const task = tasks[col + x];
      const edited = changes.get(task.id) ?? { ...task, scores: { ...task.scores } };
      const id = rows[row + y].id;
      events.push({ action:"Edición de nota", status: invalid(value.trim(),task.max) ? "Observada" : "Borrador",
        activity: task.code + " · " + task.name, student: rows[row + y].name, before: task.scores[id] ?? "",
        after: value.trim(), original:task.original?.[id], visible:task.published?.scores[id] ?? "",
        reason:task.reasons?.[id], edit:edit.current + task.id + ":" + id });
      edited.scores[id] = value.trim();
      edited.manual = { ...edited.manual, [id]: true };
      changes.set(task.id, edited);
    }));
    setError("");
    update({ [keyId]: { ...book, activities: book.activities.map(task => changes.get(task.id) ?? task) } }, events);
  }

  function move(event: KeyboardEvent<HTMLInputElement>, row: number, col: number) {
    const deltas: Record<string, number[]> = { Enter: [event.shiftKey ? -1 : 1, 0], ArrowDown: [1,0], ArrowUp: [-1,0],
      ArrowLeft: [0,-1], ArrowRight: [0,1] };
    const delta = deltas[event.key];
    if (!delta || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    table.current?.querySelector<HTMLInputElement>('[data-cell="' + (row + delta[0]) + '-' + (col + delta[1]) + '"]')?.focus();
  }

  if (!tasks.length) return <div className={s.empty}><h2>Sin actividades activas</h2><Link href="/dashboard">Volver al inicio</Link></div>;
  return <>
    <div className={s.bar}>
      <label className={s.search}><Search size={17} />
        <input type="search" aria-label="Buscar estudiante" placeholder="Buscar estudiante" value={search} onChange={e => setSearch(e.target.value)} />
      </label>
      <button aria-pressed={onlyPending} onClick={() => setOnlyPending(!onlyPending)}>Pendientes · {pendingCount}</button>
      <div className={s.legend}>{[["ok","Publicada"],["draft","Borrador"],["off","Pendiente"],["error","Inválida"]].map(([state, text]) =>
        <span key={state} data-state={state}>{text}</span>)}</div>
    </div>
    {editable ? <p>Escribe directamente o pega un rango de Excel. Usa las flechas y Enter para desplazarte. Selecciona una nota para comparar valores y anotar el motivo. Los cambios quedan pendientes de aprobación.</p> : <p>Libro de solo lectura. Selecciona una nota para consultar su detalle.</p>}
    {(error || invalidCount > 0) && <p role="alert">{error || "Hay " + invalidCount + " valores fuera de escala o con formato incorrecto."}</p>}
    {selected && <div className={s.card}><div className={s.row}>
      <div className={s.grow}><h3>{students.find(p => p.id === personId)?.name} · {selected.code}</h3>
        <p>Classroom {selected.original?.[personId] || "—"} · Propuesta {selected.scores[personId] || "—"} · Definitiva {selected.published?.scores[personId] || "—"}</p>
        {selected.manual?.[personId] && selected.original?.[personId] && selected.original[personId] !== selected.scores[personId] &&
          <p>Discrepancia con Classroom · Se conserva el ajuste manual.</p>}
      </div>
      <label className={s.search}><input readOnly={!editable} aria-label="Motivo del ajuste" placeholder="Motivo del ajuste" maxLength={200}
        onFocus={() => {edit.current = crypto.randomUUID();}} value={selected.reasons?.[personId] ?? ""} onChange={e => update({ [keyId]: { ...book,
          activities: book.activities.map(t => t === selected ? { ...t, reasons: { ...t.reasons, [personId]: e.target.value } } : t)
        } }, [{action:"Motivo del ajuste", status:"Borrador", activity:selected.code + " · " + selected.name,
          student:students.find(p => p.id === personId)?.name, reason:e.target.value, edit:edit.current,
          before:selected.published?.scores[personId] ?? "", after:selected.scores[personId] ?? ""}])} /></label>
    </div></div>}
    <div className={s.grid} tabIndex={0} role="region" aria-label="Libro de notas">
      <table ref={table}>
        <thead>
          <tr><th rowSpan={2}>Estudiante · {rows.length}</th>
            {categories.map(c => <th key={c.id} data-kind={c.id} colSpan={columns(book,c).length + 1}>{c.name} · {format(c.max)} pts</th>)}
            <th rowSpan={2}>Subtotal<small>/{format(maximum(categories))}</small></th>
          </tr>
          <tr>{categories.flatMap(c => [...columns(book,c).map(t =>
            <th key={t.id} title={t.name}>{t.code}<small>/{format(t.max)}</small></th>),
            <th key={"avg-" + c.id}>Prom.<small>/{format(c.max)}</small></th>])}</tr>
        </thead>
        <tbody>{rows.map((student, row) => {
          const values = categories.map(c => average(columns(book,c), student.id, c.max));
          return <tr key={student.id}>
            <th scope="row">{student.name}</th>
            {categories.flatMap((c, i) => [...columns(book,c).map(task => {
              const col = tasks.indexOf(task);
              const value = task.scores[student.id] ?? "";
              const old = task.published?.scores[student.id];
              const bad = invalid(value, task.max);
              const state = bad ? "error" : !value && !old ? "off" :
                old === value && task.published?.max === task.max ? "ok" : "draft";
              return <td key={task.id}><input readOnly={!editable} aria-label={student.name + " · " + task.code} data-cell={row + "-" + col}
                value={value} data-state={state} inputMode="decimal" placeholder="—" autoComplete="off"
                title={task.name + " · Máximo " + task.max + " · Publicada: " + (old || "—")}
                aria-invalid={bad} onFocus={e => { edit.current = crypto.randomUUID(); setFocus({ task: task.id, person: student.id }); setEditing(student.id); e.target.select(); }}
                onBlur={() => setEditing("")} onKeyDown={e => move(e,row,col)}
                onChange={e => write(row,col,[[e.target.value]])}
                onPaste={e => {
                  e.preventDefault();
                  const text = e.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n").replace(/\n$/, "");
                  write(row,col,text.split("\n").map(line => line.split("\t")));
                }} /></td>;
            }), <td className={s.avg} key={"avg-" + c.id}>{values[i] === null ? "—" : format(values[i])}</td>])}
            <td className={s.total}>{values.includes(null) ? "—" : format(values.reduce<number>((sum,v) => sum + (v ?? 0), 0))}</td>
          </tr>;
        })}</tbody>
      </table>
      {!rows.length && <p className={s.empty}>{students.length ? "Sin coincidencias" : "Este grupo no tiene estudiantes matriculados."}</p>}
    </div>
    <p>Ejemplo provisional · Se promedian porcentajes con igual peso. Las notas pendientes o inválidas dejan el promedio sin calcular. Se muestran hasta dos decimales.</p>
  </>;
}
