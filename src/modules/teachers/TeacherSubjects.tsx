import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { useAcademicFilters } from "../navigation/AcademicSelector";
import { classesForTeacher, type SchoolClass } from "../subjects/classes";
import { ClassDetail, ClassList, courseLabel } from "../subjects/SubjectClasses";
import styles from "../subjects/subjects.module.css";
import type { Teacher } from "./api";

type Props = { teacher: Teacher; schoolName: string; homonym: boolean };

export function TeacherSubjects({ teacher, schoolName, homonym }: Props) {
  const { year, rows: courses, subjects } = useAcademicFilters();
  const params = useSearchParams();
  const period = year.slice(-4);
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{ rows: SchoolClass[]; error?: string }>();
  const { id, institutionId } = teacher;
  useEffect(() => {
    if (!period) return;
    let live = true;
    classesForTeacher(institutionId, period, id).then(rows => {
      if (live) setResult({ rows });
    }).catch(() => {
      if (live) setResult({ rows: [], error: "No se pudieron consultar las clases del profesor." });
    });
    return () => { live = false; };
  }, [institutionId, period, id, attempt]);

  const grouped = new Map<string, SchoolClass[]>();
  for (const row of result?.rows ?? []) {
    const list = grouped.get(row.subjectId) ?? [];
    list.push(row);
    grouped.set(row.subjectId, list);
  }
  const assigned = subjects.filter(s => grouped.has(s.id));
  const selected = assigned.find(s => s.id === params.get("materia"));
  const classes = selected ? grouped.get(selected.id) ?? [] : [];
  const current = classes.find(row => row.id === params.get("clase"));
  const name = teacher.displayName + (homonym ? " · " + id.slice(-6) : "");
  const label = (courseId: string) => courseLabel(courses.find(c => c.id === courseId));
  const base = "/profesores?profesor=" + id;
  const subjectUrl = (subjectId: string) => base + "&materia=" + subjectId;
  const navigate = (path: string) => window.history.pushState(null, "", path);
  const back = current && selected ? subjectUrl(selected.id) : selected ? base : "/profesores";

  return <section className={styles.page}>
    <button className={styles.back} onClick={() => navigate(back)}>
      <ArrowLeft size={16} />Volver a {current ? "clases" : selected ? "materias del profesor" : "profesores"}
    </button>
    <div className={styles.titleBlock} style={{ borderColor: selected?.color ?? "var(--cyan)" }}>
      <h1>{selected?.name ?? name}</h1>
      <p>{selected && name + " · "}{schoolName}{year && " · " + year}{!teacher.active && " · Profesor inactivo"}
        {selected && !selected.active && " · Materia inactiva"}</p>
    </div>
    {!period ? <p>Registra una gestión para consultar las clases del profesor.</p> :
      !result ? <p role="status">Consultando materias del profesor…</p> :
      result.error || assigned.length !== grouped.size ? <div className={styles.empty}>
        <p role="alert">{result.error ?? "El catálogo de materias cambió. Actualiza la página."}</p>
        {result.error && <button onClick={() => { setResult(undefined); retry(n => n + 1); }}>Reintentar</button>}
      </div> :
      current ? <ClassDetail row={current} teacher={name} label={label} /> :
      selected ? <ClassList rows={classes} admin url={subjectUrl(selected.id)} label={label} teacher={() => name} /> :
      <div className={styles.card}>
        <h2 className={styles.sectionHeading}>Materias · {assigned.length}</h2>
        {!assigned.length && <div className={styles.empty}><p>Sin clases asignadas en esta gestión.</p></div>}
        {assigned.map(subject => {
          const list = grouped.get(subject.id) ?? [];
          const ids = new Set(list.flatMap(row => row.courseIds));
          return <button key={subject.id} className={styles.classRow} onClick={() => navigate(subjectUrl(subject.id))}>
            <span className={styles.titleBlock} style={{ borderColor: subject.color }}>
              {subject.name}{!subject.active && " · Inactiva"}
            </span>
            <span className={styles.instructor}>{list.length} {list.length === 1 ? "clase" : "clases"} ·
              {" "}{ids.size} {ids.size === 1 ? "curso" : "cursos"}</span>
            <ChevronRight size={19} />
          </button>;
        })}
      </div>}
  </section>;
}
