import { useEffect, useId, useState, type CSSProperties } from "react";
import { CheckCircle2, UsersRound } from "lucide-react";
import type { SchoolClass } from "./classes";
import { loadRoster, type RosterData, type Student } from "./roster";
import styles from "./roster.module.css";

type Props = { row: SchoolClass; label: (id: string) => string; originCourseId?: string };

export function Roster({ row, label, originCourseId }: Props) {
  const uid = useId();
  const ids = row.courseIds;
  const [selected, select] = useState(originCourseId ?? ids[0]);
  const [only, filter] = useState(false);
  const current = ids.includes(selected) ? selected : ids[0];
  return <section className={styles.roster} aria-label="Estudiantes por paralelo">
    <div className={styles.tabs} role="tablist" aria-label="Paralelos de la clase">
      {ids.map((id,i) => <button key={id} type="button" role="tab" id={uid + id}
        aria-selected={current === id} aria-controls={uid + "panel"} tabIndex={current === id ? 0 : -1}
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
      <Parallel key={current} row={row} course={current} only={only} filter={filter} />
    </div>
  </section>;
}

function Parallel({ row, course, only, filter }: {
  row: SchoolClass; course: string; only: boolean; filter: (only: boolean) => void;
}) {
  const [data, setData] = useState<RosterData>();
  const [error, setError] = useState(false);
  const [saving, save] = useState(false);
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
    save(true);
    notify("");
    try {
      const result = await loadRoster(row.institutionId, row.academicYear, row.id, course,
        { enrollmentId, revision, action: withdraw ? "withdraw" : "enroll", confirmed: true });
      setData(result);
      notify(displayName + (withdraw ? " · Inscripción cerrada." : " · Inscripción confirmada."));
    } catch (e) {
      notify(e instanceof TypeError || !(e instanceof Error) ? "Verifica la conexión y actualiza la lista." : e.message);
      setError(true);
    } finally { save(false); }
  }

  if (error) return <div className={styles.toolbar}>
    <p role="alert">{notice || "No se pudo consultar la lista de este paralelo."}</p>
    <button onClick={() => { notify(""); setData(undefined); setError(false); retry(n => n+1); }}>Actualizar lista</button>
  </div>;
  if (!data) return <p className={styles.message} role="status">Consultando estudiantes…</p>;
  const enrolled = data.students.filter(s => s.status === "enrolled");
  const visible = only || data.enrolledOnly ? enrolled : data.students;
  return <>
    <div className={styles.toolbar}>
      <h3><UsersRound size={18} />{data.enrolledOnly ? "Matriculados" : "Estudiantes"} · {visible.length}</h3>
      {!data.enrolledOnly && <label><input type="checkbox" checked={only} onChange={e => filter(e.target.checked)} />
        Solo matriculados ({enrolled.length})</label>}
    </div>
    {(saving || notice) && <p role="status" className={styles.message}>{saving ? "Guardando inscripción…" : notice}</p>}
    {!visible.length ? <p className={styles.message}>{only || data.enrolledOnly ?
      "Sin estudiantes matriculados en esta materia para el paralelo." : "Este paralelo aún no tiene matrículas activas."}</p> :
      <div className={styles.scroll}><table aria-label="Lista de estudiantes">
        <thead><tr><th>N.º</th><th>Estudiante</th><th>Matrícula en la clase</th></tr></thead>
        <tbody>{visible.map(s => <StudentRow key={s.studentCode} student={s} saving={saving} change={data.enrolledOnly ? undefined : change} />)}</tbody>
      </table></div>}
  </>;
}

function StudentRow({ student, saving, change }: {
  student: Student; saving: boolean; change?: (student: Student) => void;
}) {
  const enrolled = student.status === "enrolled";
  const title = enrolled ? "Matriculado" : student.status === "alternative" ? "Otra alternativa" : "Sin matrícula en esta clase";
  return <tr>
    <td>{student.listNumber ?? "—"}</td>
    <th scope="row">{student.displayName}<small>{student.studentCode}</small></th>
    <td><div className={styles.state} style={{ "--subject": student.color ?? "var(--line)" } as CSSProperties}>
      <strong>{enrolled && <CheckCircle2 size={15} />}{title}</strong>
      {student.subjectName && <span>{student.subjectName}</span>}
    </div>
      {change && student.enrollmentId && student.revision !== undefined && (student.status === "alternative" ?
        <small>Para cambiar, cierra primero la inscripción en {student.subjectName ?? "la otra clase"}.</small> :
        <button type="button" className={styles.action} disabled={saving} onClick={() => change(student)}>
          {enrolled ? "Cerrar inscripción" : "Inscribir"}
        </button>)}
    </td>
  </tr>;
}
