import { useEffect, useId, useState, type CSSProperties } from "react";
import { CheckCircle2, UsersRound } from "lucide-react";
import type { SchoolClass } from "./classes";
import { loadRoster, type Registration, type RosterData, type Student } from "./roster";
import styles from "./roster.module.css";

type Props = { row: SchoolClass; label: (id: string) => string; originCourseId?: string };

export function Roster({ row, label, originCourseId }: Props) {
  const uid = useId();
  const ids = row.courseIds;
  const [selected, select] = useState(originCourseId ?? ids[0]);
  const [saving, save] = useState(false);
  const [only, filter] = useState(false);
  const current = ids.includes(selected) ? selected : ids[0];
  return <section className={styles.roster} aria-label="Estudiantes por paralelo">
    <div className={styles.tabs} role="tablist" aria-label="Paralelos de la clase">
      {ids.map((id,i) => <button key={id} type="button" role="tab" id={uid + id}
        disabled={saving} aria-selected={current === id} aria-controls={uid + "panel"} tabIndex={current === id ? 0 : -1}
        onClick={() => select(id)} onKeyDown={event => {
          const next = { ArrowLeft: i-1, ArrowRight: i+1, Home: 0, End: ids.length-1 }[event.key];
          if (next === undefined) return;
          event.preventDefault();
          const target = ids[(next + ids.length) % ids.length];
          select(target);
          document.getElementById(uid + target)?.focus();
        }}>{label(id)}</button>)}
    </div>
    <div role="tabpanel" id={uid + "panel"} aria-labelledby={uid + current} tabIndex={0}>
      <Parallel key={row.id + current} saving={saving} save={save} courseName={label(current)} row={row} course={current} only={only} filter={filter} />
    </div>
  </section>;
}

function Parallel({ row, course, only, filter, saving, save, courseName }: {
  saving: boolean; save: (value: boolean) => void; courseName: string;
  row: SchoolClass; course: string; only: boolean; filter: (only: boolean) => void;
}) {
  const [data, setData] = useState<RosterData>();
  const [error, setError] = useState(false);
  const [picked, pick] = useState<string[]>([]);
  const [notice, notify] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true;
    loadRoster(row.institutionId, row.academicYear, row.id, course).then(result => {
      if (live) setData(result);
    }).catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, [row.institutionId, row.academicYear, row.id, course, attempt]);

  async function change(student: Student) {
    const { enrollmentId, revision, displayName, status } = student;
    if (!enrollmentId || revision === undefined || saving || data?.enrolledOnly || status === "alternative") return;
    const withdraw = status === "enrolled";
    const prompt = withdraw ? "¿Cerrar la inscripción de " + displayName +
      " en esta clase? Se conservan las notas y la matrícula anual." : "¿Inscribir a " + displayName + " en esta clase?";
    if (!window.confirm(prompt)) return;
    await submit({ enrollmentId, revision, action: withdraw ? "withdraw" : "enroll", confirmed: true },
      displayName + (withdraw ? " · Inscripción cerrada." : " · Inscripción confirmada."));
  }

  async function submit(input: Registration, message: string) {
    save(true);
    notify("");
    try {
      const result = await loadRoster(row.institutionId, row.academicYear, row.id, course, input);
      setData(result);
      notify(message);
    } catch (e) {
      notify(e instanceof TypeError || !(e instanceof Error) ? "Verifica la conexión y actualiza la lista." : e.message);
      setError(true);
    } finally { pick([]); save(false); }
  }

  if (error) return <div className={styles.toolbar}>
    <p role="alert">{notice || "No se pudo consultar la lista de este paralelo."}</p>
    <button onClick={() => { notify(""); setData(undefined); setError(false); retry(n => n+1); }}>Actualizar lista</button>
  </div>;
  if (!data) return <p className={styles.message} role="status">Consultando estudiantes…</p>;
  const enrolled = data.students.filter(s => s.status === "enrolled");
  const visible = only || data.enrolledOnly ? enrolled : data.students;
  const selectable = !only && !data.enrolledOnly && visible.some(s => s.status === "unassigned" && s.enrollmentId && s.revision !== undefined);
  function toggle(id: string) {
    notify("");
    pick(ids => ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id]);
  }
  function enrollSelected() {
    if (saving || !selectable) return;
    const students = visible.flatMap(({ enrollmentId, revision, status }) =>
      enrollmentId && picked.includes(enrollmentId) && status === "unassigned" && revision !== undefined
        ? [{ enrollmentId, revision }] : []);
    if (!students.length || students.length !== picked.length) return;
    const count = students.length;
    const summary = count === 1 ? "1 estudiante" : count + " estudiantes";
    if (window.confirm("¿Inscribir a " + summary + " de " + courseName + " en esta clase?"))
      void submit({ students, confirmed: true }, "Inscripción confirmada para " + summary + " de " + courseName + ".");
  }
  return <>
    <div className={styles.toolbar}>
      <h3><UsersRound size={18} />{data.enrolledOnly ? "Matriculados" : "Estudiantes"} · {visible.length}</h3>
      {!data.enrolledOnly && <label><input type="checkbox" disabled={saving || !!picked.length} checked={only} onChange={e => filter(e.target.checked)} />
        Solo matriculados ({enrolled.length})</label>}
    </div>
    {selectable && <div className={styles.selection}>
      <span>Seleccionados · {picked.length}{picked.length === 100 && " (máximo por grupo)"}</span>
      {!!picked.length && <button type="button" disabled={saving} onClick={() => pick([])}>Limpiar selección</button>}
      <button type="button" disabled={saving || !picked.length} onClick={enrollSelected}>Inscribir seleccionados ({picked.length})</button>
    </div>}
    {(saving || notice) && <p role="status" className={styles.message}>{saving ? "Guardando inscripción…" : notice}</p>}
    {!visible.length ? <p className={styles.message}>{only || data.enrolledOnly ?
      "Sin estudiantes matriculados en esta materia para el paralelo." : "Este paralelo aún no tiene matrículas activas."}</p> :
      <div className={styles.scroll}><table aria-label="Lista de estudiantes">
        <thead><tr><th>N.º</th><th>Estudiante</th><th>Matrícula en la clase</th></tr></thead>
        <tbody>{visible.map(s => <StudentRow key={s.studentCode} student={s}
          saving={saving} limit={picked.length >= 100} selected={picked.includes(s.enrollmentId ?? "")} toggle={selectable ? toggle : undefined}
          change={data.enrolledOnly || picked.length ? undefined : change} owner={!data.enrolledOnly} />)}</tbody>
      </table></div>}
  </>;
}

function StudentRow({ student, saving, change, selected, toggle, owner, limit }: {
  limit: boolean;
  selected: boolean; toggle?: (id: string) => void; owner: boolean;
  student: Student; saving: boolean; change?: (student: Student) => void;
}) {
  const enrolled = student.status === "enrolled";
  const title = enrolled ? "Matriculado" : student.status === "alternative" ? "Otra alternativa" : "Sin matrícula en esta clase";
  return <tr>
    <td>{toggle && student.status === "unassigned" && student.enrollmentId && student.revision !== undefined ?
      <label className={styles.pick}>{student.listNumber ?? "—"}
        <input type="checkbox" aria-label={"Seleccionar " + student.displayName + " " + student.studentCode}
          checked={selected} disabled={saving || (limit && !selected)} onChange={() => toggle(student.enrollmentId!)} />
      </label> : student.listNumber ?? "—"}</td>
    <th scope="row">{student.displayName}<small>{student.studentCode}</small></th>
    <td><div className={styles.state} style={{ "--subject": student.color ?? "var(--line)" } as CSSProperties}>
      <strong>{enrolled && <CheckCircle2 size={15} />}{title}</strong>
      {student.subjectName && <span>{student.subjectName}</span>}
    </div>
      {owner && student.enrollmentId && student.revision !== undefined && (student.status === "alternative" ?
        <small>Para cambiar, cierra primero la inscripción en {student.subjectName ?? "la otra clase"}.</small> :
        change && <button type="button" className={styles.action} disabled={saving} onClick={() => change(student)}>
          {enrolled ? "Cerrar inscripción" : "Inscribir"}
        </button>)}
    </td>
  </tr>;
}
