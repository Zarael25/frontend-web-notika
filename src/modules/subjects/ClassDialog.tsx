import { useEffect, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { listTeachers, type Teacher } from "../teachers/api";
import type { Course } from "../courses/catalog";
import type { Subject } from "./catalog";
import { createClass, listClasses, type SchoolClass } from "./classes";
import styles from "./subjects.module.css";

function label(course: Course) {
  return course.grade + ".º " + course.group + " · " + course.level + " · " + course.shift;
}

export function ClassDialog({ subject, year, courses, close, saved }: {
  subject: Subject; year: string; courses: Course[]; close: () => void; saved: (ids: string[]) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<{ teachers: Teacher[]; classes: SchoolClass[] }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const school = subject.institutionId;

  useEffect(() => {
    let live = true;
    dialog.current?.showModal();
    Promise.all([listTeachers(school), listClasses(school, year)]).then(([teachers, rows]) => {
      if (live) setData({ teachers, classes: rows.filter(row => row.subjectId === subject.id) });
    }).catch(() => { if (live) setError("No se pudieron consultar las clases. Cierra y vuelve a intentarlo."); });
    return () => { live = false; };
  }, [school, year, subject.id]);

  const teachers = data?.teachers.filter(t => t.active) ?? [];
  const used = data?.classes.flatMap(row => row.courseIds) ?? [];
  const available = courses.filter(row => row.active && !used.includes(row.id));
  const teacherName = (t: Teacher) => t.displayName + (data?.teachers.some(other =>
    other.id !== t.id && other.displayName === t.displayName) ? " · " + t.id.slice(-6) : "");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !chosen.length) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const row = await createClass(school, year, {
        subjectId: subject.id, teacherId: String(form.get("teacher")), courseIds: chosen,
        terms: [1,2,3].map(i => ({ practice: Number(form.get("practice" + i)), exam: Number(form.get("exam" + i)) })),
      });
      saved([...used, ...row.courseIds]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Revisa la conexión.");
      setBusy(false);
    }
  }

  return <dialog ref={dialog} aria-labelledby="classTitle" onCancel={event => busy ? event.preventDefault() : close()}>
    <div className={styles.header}>
      <h2 id="classTitle">{subject.name} · {year}</h2>
      <button disabled={busy} aria-label="Cerrar" onClick={close}><X size={18} /></button>
    </div>
    {!data && !error && <p>Consultando clases…</p>}
    {data && (!available.length ? <p>{used.length ? "No quedan cursos activos por asignar." : "Registra un curso activo en esta gestión."}</p>
      : !teachers.length ? <p>Registra o activa un profesor para crear una clase.</p> :
      <form onSubmit={submit} className={styles.assignment}>
        <h3>Nueva clase</h3>
        <label>Profesor<select name="teacher" required defaultValue="">
          <option value="" disabled>Selecciona un profesor</option>
          {teachers.map(t => <option value={t.id} key={t.id}>{teacherName(t)}</option>)}
        </select></label>
        <fieldset><legend>Cursos de la misma clase</legend>
          {available.map(c => <label key={c.id}>
            <input type="checkbox" checked={chosen.includes(c.id)} onChange={e =>
              setChosen(e.target.checked ? [...chosen,c.id] : chosen.filter(id => id !== c.id))} />
            {label(c)}
          </label>)}
        </fieldset>
        <div className={styles.limits}>
          <span>Máximos</span><span>Prácticos</span><span>Exámenes</span>
          {[1,2,3].map(i => <div key={i}>
            <span>{i}.º trimestre</span>
            <input aria-label={"Prácticos trimestre " + i} type="number" name={"practice"+i} required min="1" defaultValue="40" />
            <input aria-label={"Exámenes trimestre " + i} type="number" name={"exam"+i} required min="1" defaultValue="45" />
          </div>)}
        </div>
        <p>Los promedios quedan ocultos. Los estudiantes se matriculan después.</p>
        <footer><button type="button" disabled={busy} onClick={close}>Cancelar</button>
          <button className={styles.primary} disabled={busy || !chosen.length}>{busy ? "Guardando…" : "Crear clase"}</button>
        </footer>
      </form>)}
    {error && <p role="alert">{error}</p>}
  </dialog>;
}
