import { useEffect, useState } from "react";
import { ArrowLeft, ChevronRight, Plus, UserRound } from "lucide-react";
import type { Course } from "../courses/catalog";
import type { Subject } from "./catalog";
import { classesForSubject, type SubjectClass, type SchoolClass } from "./classes";
import { Roster } from "./ClassRoster";
import { ClassDialog } from "./ClassDialog";
import styles from "./subjects.module.css";

type Props = {
  subject: Subject; schoolName: string; year: string; courses: Course[];
  admin: boolean; classId: string | null; saved: (subject: Subject) => void;
};

export function courseLabel(course?: Course) {
  if (!course) return "Curso no disponible";
  return course.grade + ".º " + course.group + " · " + course.level + " · " + course.shift +
    (course.active ? "" : " · Inactivo");
}

export function SubjectClasses({ subject, schoolName, year, courses, admin, classId, saved }: Props) {
  const [creating, setCreating] = useState(false);
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState("");
  const [data, setData] = useState<{ rows: SubjectClass[]; version: number; error?: string }>();
  const school = subject.institutionId;
  useEffect(() => {
    let live = true;
    classesForSubject(school, year, subject.id).then(rows => {
      if (live) setData({ rows, version });
    }).catch(() => {
      if (live) setData({ rows: [], version, error: "No se pudieron consultar las clases de esta materia." });
    });
    return () => { live = false; };
  }, [school, year, subject.id, version]);

  const loaded = data?.version === version ? data : undefined;
  const rows = loaded?.rows ?? [];
  const current = rows.find(row => row.id === classId);
  const url = "/materias?materia=" + subject.id;
  const label = (id: string) => courseLabel(courses.find(c => c.id === id));
  const teacher = (row: SubjectClass) => {
    const duplicate = rows.some(other => other.teacherId !== row.teacherId && other.teacherName === row.teacherName);
    return (row.teacherName ?? "Profesor de registro anterior") +
      (duplicate && row.teacherId ? " · " + row.teacherId.slice(-6) : "");
  };

  return <section className={styles.page}>
    <button className={styles.back} onClick={() => window.history.pushState(null, "", classId ? url : "/materias")}>
      <ArrowLeft size={16} />{classId ? "Volver a clases" : "Volver a materias"}
    </button>
    <div className={styles.header}>
      <div className={styles.titleBlock} style={{ borderColor: subject.color }}>
        <h1>{subject.name}</h1>
        <p>{schoolName} · Gestión {year}{!subject.active && " · Materia inactiva"}</p>
      </div>
      {admin && subject.active && !classId && <button className={styles.primary} onClick={() => setCreating(true)}>
        <Plus size={18} />Nueva clase
      </button>}
    </div>
    {notice && !classId && <p role="status">{notice}</p>}
    {!loaded ? <p role="status">Consultando clases…</p> : loaded.error ?
      <div className={styles.empty}><p role="alert">{loaded.error}</p>
        <button onClick={() => setVersion(v => v+1)}>Reintentar</button></div> :
      classId ? current ? <ClassDetail row={current} teacher={teacher(current)} label={label} /> :
        <div className={styles.empty}><p>Clase no disponible en esta gestión.</p></div> :
      <ClassList rows={rows} admin={admin} url={url} label={label} teacher={teacher} />}
    {creating && <ClassDialog subject={subject} year={year} courses={courses}
      close={() => setCreating(false)} saved={ids => {
        saved({ ...subject, groups: { ...subject.groups, [year]: ids } });
        setNotice("Clase creada en la gestión " + year);
        setCreating(false);
        setVersion(v => v+1);
      }} />}
  </section>;
}

export function ClassList<T extends SchoolClass>({ rows, admin, url, label, teacher }: {
  rows: T[]; admin: boolean; url: string; label: (id: string) => string; teacher: (row: T) => string;
}) {
  return <div className={styles.card}>
        <h2 className={styles.sectionHeading}>{admin ? "Clases" : "Clases asignadas"} · {rows.length}</h2>
        {!rows.length && <div className={styles.empty}><p>Sin clases en esta gestión.</p></div>}
        {rows.map(row => <button className={styles.classRow} key={row.id}
          onClick={() => window.history.pushState(null, "", url + "&clase=" + row.id)}>
          <span className={styles.classCourses}>{row.courseIds.map(id => <span key={id}>{label(id)}</span>)}</span>
          <span className={styles.instructor}><UserRound size={17} />{teacher(row)}</span>
          <ChevronRight size={19} />
        </button>)}
      </div>;
}

export function ClassDetail({ row, teacher, label, originCourseId }: {
  row: SchoolClass; teacher: string; label: (id: string) => string; originCourseId?: string;
}) {
  return <article className={styles.card}>
    <div className={styles.detail}>
      <h2 className={styles.instructor}><UserRound size={20} />{teacher}</h2>
    </div>
    <Roster key={row.id + (originCourseId ?? "")} row={row} label={label} originCourseId={originCourseId} />
    <table className={styles.maxima}>
      <caption>Máximos por trimestre</caption>
      <thead><tr><th>Trimestre</th><th>Prácticos</th><th>Exámenes</th></tr></thead>
      <tbody>{row.terms.map((term,i) => <tr key={i}>
        <th scope="row">{i+1}.º</th><td>{term.practice}</td><td>{term.exam}</td>
      </tr>)}</tbody>
    </table>
  </article>;
}
