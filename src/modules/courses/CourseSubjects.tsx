import { useEffect, useState } from "react";
import { ArrowLeft, ChevronRight, UserRound } from "lucide-react";
import type { Institution } from "../institutions/registry";
import { useAcademicFilters } from "../navigation/AcademicSelector";
import { classesForCourse, type CourseClass } from "../subjects/classes";
import { ClassDetail, courseLabel } from "../subjects/SubjectClasses";
import styles from "../subjects/subjects.module.css";
import type { Course } from "./catalog";

type Props = { course: Course; school: Institution; classId: string | null };

export function CourseSubjects({ course, school, classId }: Props) {
  const { rows: courses, year } = useAcademicFilters();
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{ rows: CourseClass[]; error?: string }>();
  const period = year.slice(-4);
  useEffect(() => {
    let live = true;
    classesForCourse(school.id, period, course.id).then(rows => {
      if (live) setResult({ rows });
    }).catch(() => {
      if (live) setResult({ rows: [], error: "No se pudieron consultar las materias del curso." });
    });
    return () => { live = false; };
  }, [school.id, course.id, period, attempt]);

  const rows = result?.rows ?? [];
  const current = rows.find(row => row.id === classId);
  const url = "/cursos?curso=" + course.id;
  const label = (id: string) => courseLabel(courses.find(item => item.id === id));
  const teacher = (row: CourseClass) => {
    const duplicate = rows.some(other => other.teacherId !== row.teacherId && other.teacherName === row.teacherName);
    return (row.teacherName ?? "Profesor de registro anterior") +
      (duplicate && row.teacherId ? " · " + row.teacherId.slice(-6) : "");
  };

  return <section className={styles.page}>
    <button className={styles.back} onClick={() => window.history.pushState(null, "", classId ? url : "/cursos")}>
      <ArrowLeft size={16} />{classId ? "Volver a materias de " + course.grade + ".º " + course.group : "Volver a cursos"}
    </button>
    <div className={styles.titleBlock} style={{ borderColor: current?.subjectColor ?? "var(--cyan)" }}>
      <h1>{current?.subjectName ?? courseLabel(course)}</h1>
      <p>{school.name} · {year}
        {current && !current.subjectActive && " · Materia inactiva"}</p>
    </div>
    {!result ? <p role="status">Consultando materias…</p> : result.error ?
      <div className={styles.empty}><p role="alert">{result.error}</p>
        <button onClick={() => { setResult(undefined); retry(n => n + 1); }}>Reintentar</button></div> :
      classId ? current ?
        <ClassDetail row={current} teacher={teacher(current)} label={label} originCourseId={course.id} /> :
        <p role="alert">Esta clase no está disponible para el curso seleccionado.</p> :
      <div className={styles.card}>
        <h2 className={styles.sectionHeading}>Materias · {rows.length}</h2>
        {!rows.length && <div className={styles.empty}><p>Sin materias asignadas a este curso en la gestión {period}.</p></div>}
        {rows.map(row => <button key={row.id} className={styles.classRow}
          onClick={() => window.history.pushState(null, "", url + "&clase=" + row.id)}>
          <span className={styles.classCourses + " " + styles.titleBlock} style={{ borderColor: row.subjectColor }}>
            {row.subjectName}{!row.subjectActive && " · Inactiva"}
            {row.courseIds.length > 1 && <small>Compartida con {row.courseIds.filter(id => id !== course.id).map(label).join(", ")}</small>}
          </span>
          <span className={styles.instructor}><UserRound size={17} />{teacher(row)}</span>
          <ChevronRight size={19} />
        </button>)}
      </div>}
  </section>;
}
