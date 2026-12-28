import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { CourseSubjects } from "./CourseSubjects";
import Link from "next/link";
import { GraduationCap, Moon, Pencil, Plus, Power, Search, Sun, Sunset, X } from "lucide-react";
import type { WebRole } from "../auth/account";
import type { Institution } from "../institutions/registry";
import { useAcademicFilters } from "../navigation/AcademicSelector";
import { saveCourse } from "./api";
import { gradeLabel, levels, shifts, type Course } from "./catalog";
import styles from "./courses.module.css";

type Editor = { previous: Institution; course?: Course; toggle?: boolean };
const icons = { Mañana: Sun, Tarde: Sunset, Noche: Moon };

export function Courses({ role }: { role: WebRole }) {
  const { institution, year } = useAcademicFilters();
  if (!institution) return <div className={styles.card}>
    <h1>Cursos</h1><p>Sin institución activa para consultar.</p>
    {role === "admin" && <Link href="/instituciones">Gestionar instituciones</Link>}
  </div>;
  return <Directory key={institution.id + year} item={institution} admin={role === "admin"} />;
}

function Directory({ item, admin }: { item: Institution; admin: boolean }) {
  const { rows, year, courseSaved } = useAcademicFilters();
  const [query, setQuery] = useState("");
  const [shift, setShift] = useState("");
  const [status, setStatus] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [notice, setNotice] = useState("");
  const params = useSearchParams();
  const opened = rows.find(row => row.id === params.get("curso"));
  if (opened) return <CourseSubjects key={opened.id} course={opened} school={item}
    classId={params.get("clase")} />;
  const open = (id: string) => window.history.pushState(null, "", "/cursos?curso=" + id);
  const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
  const visible = rows.filter(row => {
    const match = [gradeLabel(row), row.grade + " " + row.group, "Paralelo " + row.group, row.level + " " + row.grade + row.group]
      .some(text => normalize(text).includes(normalize(query)));
    return match && (!shift || row.shift === shift) && (!status || row.active === (status === "active"));
  });

  function reset() {
    setShift("");
    setQuery("");
    setStatus("");
  }

  return (
    <section className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Cursos, paralelos y turnos</h1>
          <p>{item.name} · {year}{!admin && " · Cursos asignados"}</p>
        </div>
        {admin && <button className={styles.primary} onClick={() => setEditor({ previous: item })}>
          <Plus size={19} />Nuevo curso
        </button>}
      </div>
      {notice && <p role="status">{notice}</p>}
      <div className={styles.card}>
        <div className={styles.tools}>
          <label><Search size={18} /><input type="search" value={query} aria-label="Buscar curso o paralelo"
            placeholder="Buscar curso o paralelo" onChange={e => setQuery(e.target.value)} /></label>
          <select aria-label="Filtrar por turno" value={shift} onChange={e => setShift(e.target.value)}>
            <option value="">Todos los turnos</option>{shifts.map(value => <option key={value}>{value}</option>)}
          </select>
          <select aria-label="Filtrar por estado" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="">Todos los estados</option><option value="active">Activos</option><option value="inactive">Inactivos</option>
          </select>
        </div>
        {visible.length ? <table aria-label="Cursos por gestión">
          <thead><tr><th>Curso</th><th>Paralelo</th><th>Turno</th><th>Estudiantes</th><th>Estado</th><th>Acciones</th></tr></thead>
          <tbody>{visible.map(row => {
            const Icon = icons[row.shift];
            const label = gradeLabel(row) + " " + row.group + " · " + row.shift;
            const toggle = row.active ? "Desactivar" : "Reactivar";
            return <tr key={row.id}>
              <th scope="row"><button className={styles.grade} aria-label={"Abrir " + label}
                onClick={() => open(row.id)}><span>{row.grade}.º</span>{row.level}</button></th>
              <td><small>Paralelo </small>{row.group}</td>
              <td><span className={styles.shift}><Icon size={17} aria-hidden />{row.shift}</span></td>
              <td>{row.enrollmentCount}<small>{row.enrollmentCount === 1 ? " estudiante" : " estudiantes"}</small></td>
              <td><b data-active={row.active}>{row.active ? "Activo" : "Inactivo"}</b></td>
              <td><div className={styles.actions}>
                <button aria-label={"Materias de " + label} onClick={() => open(row.id)}>Materias</button>
                {admin && <>
                <button title="Editar" aria-label={"Editar " + label} onClick={() => setEditor({ previous: item, course: row })}><Pencil size={17} /></button>
                <button title={toggle} aria-label={toggle + " " + label} onClick={() => setEditor({ previous: item, course: row, toggle: true })}><Power size={17} /></button>
                </>}
              </div></td>
            </tr>;
          })}</tbody>
        </table> : <div className={styles.empty}>
          <GraduationCap size={34} /><h2>{rows.length ? "Sin coincidencias" : admin ? "Aún no hay cursos en esta gestión" : "Sin cursos activos asignados"}</h2>
          {!!rows.length && <button onClick={reset}>Limpiar filtros</button>}
        </div>}
        <p className={styles.caption}>{visible.length} de {rows.length} grupos · Matrículas activas de la gestión</p>
      </div>
      {admin && editor && <CourseDialog editor={editor} year={year.slice(-4)} close={() => setEditor(null)}
        saved={(row, message) => { courseSaved(row); reset(); setNotice(message); setEditor(null); }} />}
    </section>
  );
}

function CourseDialog({ editor, year, close, saved }: {
  editor: Editor; year: string; close: () => void; saved: (row: Course, message: string) => void;
}) {
  const { previous, course, toggle } = editor;
  const [level, setLevel] = useState<Course["level"]>(course?.level ?? "Secundaria");
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const action = toggle ? (course?.active ? "Desactivar" : "Reactivar") : course ? "Editar" : "Nuevo";
  useEffect(() => { dialog.current?.showModal(); }, []);

  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const data = new FormData(event.currentTarget);
    const fields = toggle && course ? { active: !course.active } : {
      grade: Number(data.get("grade")), level, group: String(data.get("group")).trim().toUpperCase(),
      shift: data.get("shift") as Course["shift"],
    };
    if (fields.group !== undefined && (!fields.group || fields.group.length > 4))
      return setError("Usa entre 1 y 4 caracteres para el paralelo.");
    setSaving(true);
    setError("");
    try {
      const row = await saveCourse(previous.id, year, fields, course?.id);
      saved(row, gradeLabel(row) + " " + row.group + " · " + row.shift + " · " +
        (toggle ? row.active ? "Curso reactivado" : "Curso desactivado" : "Cambios guardados"));
    } catch (cause) {
      setSaving(false);
      setError(cause instanceof Error ? cause.message : "No se pudo guardar.");
    }
  }

  return (
    <dialog onCancel={event => { if (saving) event.preventDefault(); }} ref={dialog} onClose={close} aria-labelledby="course-title">
      <form onSubmit={submit} onChange={() => setError("")}>
        <div className={styles.header}>
          <h2 id="course-title">{action} curso</h2>
          <button disabled={saving} type="button" aria-label="Cerrar" onClick={() => dialog.current?.close()}><X size={20} /></button>
        </div>
        <p>{previous.name} · Gestión {year}</p>
        {toggle && course ? <>
          <h3>{gradeLabel(course)} · Paralelo {course.group} · {course.shift}</h3>
          <p>{course.active ? "Dejará de aparecer en los selectores de clase. Se conservarán las matrículas y el historial." :
            "Volverá a estar disponible en los selectores de clase."}</p>
        </> : <div className={styles.fields}>
          <label>Nivel<select disabled={saving} value={level} onChange={e => setLevel(e.target.value as Course["level"])}>
            {levels.map(value => <option key={value}>{value}</option>)}
          </select></label>
          <label>Grado<select disabled={saving} name="grade" defaultValue={course?.grade ?? 1}>
            {Array.from({ length: level === "Inicial" ? 2 : 6 }, (_, i) => <option key={i} value={i + 1}>{i + 1}.º</option>)}
          </select></label>
          <label>Paralelo<input disabled={saving} name="group" required maxLength={4} placeholder="Ej. A" defaultValue={course?.group} /></label>
          <label>Turno<select disabled={saving} name="shift" defaultValue={course?.shift}>
            {shifts.map(value => <option key={value}>{value}</option>)}
          </select></label>
        </div>}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button disabled={saving} type="button" onClick={() => dialog.current?.close()}>Cancelar</button>
          <button disabled={saving} className={styles.primary}>{saving ? "Guardando…" : toggle ? action : "Guardar curso"}</button>
        </footer>
      </form>
    </dialog>
  );
}
