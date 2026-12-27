import Link from "next/link";
import { changeSelection, visibleFields, type AcademicField } from "./academicFields";
import { listSchools, type School as SchoolRecord } from "../institutions/api";
import { loadCalendar } from "../periods/api";
import type { Calendar } from "../periods/calendar";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import { extras, type Institution } from "@/modules/institutions/registry";
import { calendarFor, orderedYears, terms } from "@/modules/periods/calendar";
import { useRegistry } from "@/modules/institutions/useRegistry";
import { listCourses } from "../courses/api";
import { gradeLabel, type Course } from "../courses/catalog";
import { listSubjects } from "../subjects/api";
import type { Subject } from "../subjects/catalog";
import { CalendarDays, School, Layers, BookOpen, GraduationCap, Users } from "lucide-react";
import type { WebAccount } from "@/modules/auth/account";
import styles from "./panel.module.css";

const fields = [
  ["year", "Gestión", CalendarDays, []],
  ["term", "Trimestre", Layers, terms],
  ["grade", "Curso", GraduationCap, []],
  ["group", "Paralelo y turno", Users, []],
  ["subject", "Materia", BookOpen, []],
] as const;

const key = "notika.academic.context";

function restore(): Record<string, string> {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

type Filters = Record<(typeof fields)[number][0], string> & {
  school: string;
  institution?: Institution;
  schoolName: string;
  courses: number;
  rows: Course[];
  courseSaved: (course: Course) => void;
  course?: Course;
  catalog: Subject[];
  subjects: Subject[];
  subjectSaved: (row: Subject) => void;
  assignedCount: number;
  students: number;
  unavailable: boolean;
  updateCalendar: (calendar: Calendar) => void;
};
const AcademicContext = createContext<Filters | null>(null);

export function useAcademicFilters() {
  const filters = useContext(AcademicContext);
  if (!filters) throw new Error("Missing academic context");
  return filters;
}

export function AcademicSelector({ configuring: calendarPage, institutionOnly, catalogPage, enrollments, classroom, role, children }: {
  catalogPage: boolean;
  enrollments: boolean;
  institutionOnly: boolean;
  configuring: boolean;
  classroom: boolean;
  role: WebAccount["role"];
  children: ReactNode;
}) {
  const configuring = calendarPage || institutionOnly;
  const [values, setValues] = useState(restore);
  const prototypes = useRegistry();
  const [entries, setEntries] = useState<SchoolRecord[] | null>(null);
  const [loaded, setLoaded] = useState<{ id: string; calendar: Calendar } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    listSchools().then(rows => { if (live) setEntries(rows.filter(row => row.active)); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);
  const active = entries ?? [];
  const remote = active.find(item => item.id === values.schoolId) ?? active[0];
  const school = remote?.id ?? "";
  useEffect(() => {
    if (!school || institutionOnly) return;
    let live = true;
    loadCalendar(school).then(calendar => { if (live) setLoaded({ id: school, calendar }); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [school, institutionOnly]);
  const local = role === "admin" ? prototypes?.find(row => row.id === school) : undefined;
  const base = remote && { ...remote, ...extras(local), calendar: loaded?.id === school ? loaded.calendar : undefined };
  const calendar = calendarFor(base);
  const current = calendar.active;
  const signature = school + ":" + current + ":" + calendar.years[current];
  const years = orderedYears(calendar).map(year => "Gestión " + year);
  if (base?.calendar && (school !== values.schoolId || signature !== values.signature)) {
    setValues({ schoolId: school, signature, year: current ? "Gestión " + current : "", term: terms[calendar.years[current] - 1] ?? "" });
  }
  const year = years.includes(values.year) ? values.year : years[0] ?? "";
  const period = year.slice(-4);
  const [attempt, setAttempt] = useState(0);
  const scope = school + ":" + period + ":" + role + ":" + attempt;
  const [directory, setDirectory] = useState<{ scope: string; rows: Course[]; error?: string }>();
  useEffect(() => {
    if (!school || !period || configuring) return;
    let live = true;
    listCourses(school, period).then(rows => {
      if (live) setDirectory({ scope, rows });
    }).catch(error => {
      if (live) setDirectory({ scope, rows: [], error: error.message || "No se pudieron consultar los cursos." });
    });
    return () => { live = false; };
  }, [school, period, scope, configuring]);
  const loadedCourses = directory?.scope === scope ? directory : undefined;
  const rows = loadedCourses?.rows ?? [];
  const selected = base && { ...base, groupsByYear: { [period]: rows } };
  const needsSubjects = catalogPage || classroom || enrollments;
  const [subjectData, setSubjectData] = useState<{ scope: string; list: Subject[]; error?: string }>();
  useEffect(() => {
    if (!school || !needsSubjects) return;
    let live = true;
    listSubjects(school).then(list => {
      if (live) setSubjectData({scope, list});
    }).catch(cause => {
      if (live) setSubjectData({scope, list:[], error:cause.message || "No se pudieron consultar las materias."});
    });
    return () => { live = false; };
  }, [school, scope, needsSubjects]);
  const loadedSubjects = subjectData?.scope === scope ? subjectData : undefined;
  const subjects = loadedSubjects?.list ?? [];
  const activeRows = rows.filter(row => row.active);
  const catalog = subjects.filter(subject => subject.active);
  const assignedCount = catalog.filter(subject => activeRows.some(row => subject.groups[period]?.includes(row.id))).length;
  const grades = [...new Set(activeRows.map(gradeLabel))];
  const grade = grades.includes(values.grade) ? values.grade : grades[0];
  const groups = activeRows.filter(row => gradeLabel(row) === grade)
    .map(row => "Paralelo " + row.group + " · " + row.shift);
  const group = groups.includes(values.group) ? values.group : groups[0];
  const course = activeRows.find(row => gradeLabel(row) === grade && "Paralelo " + row.group + " · " + row.shift === group);
  const names = course ? catalog.filter(subject => subject.groups[period]?.includes(course.id)).map(subject => subject.name) : [];
  const filters: Filters = {
    year, term: "", grade: "", group: "", subject: "",
    updateCalendar: (next: Calendar) => setLoaded({ id: school, calendar: next }),
    school, institution: selected, schoolName: selected?.name ?? "", unavailable: entries === null,
    courseSaved: saved => setDirectory(previous => {
      if (previous?.scope !== scope) return previous;
      const next = [...previous.rows.filter(row => row.id !== saved.id), saved];
      next.sort((a, b) => a.level.localeCompare(b.level) || a.grade - b.grade ||
        a.group.localeCompare(b.group) || a.shift.localeCompare(b.shift));
      return { scope, rows: next };
    }),
    subjects,
    subjectSaved: saved => setSubjectData(previous => {
      if (previous?.scope !== scope) return previous;
      const list = [...previous.list.filter(row => row.id !== saved.id), saved];
      return { scope, list: list.sort((a, b) => a.name.localeCompare(b.name, "es")) };
    }),
    rows, course, catalog, assignedCount, students: selected?.students ?? 0, courses: activeRows.length,
  };
  const controls = fields.map(([id, label, Icon, options]) => {
    const choices: readonly string[] = id === "year" ? years :
      id === "grade" ? grades : id === "group" ? groups :
      id === "subject" ? (names.length ? names : ["Sin materias asignadas"]) : options;
    filters[id] = choices.find(v => v === values[id]) ?? choices[0] ?? "";
    return { id, label, Icon, choices };
  });

  useEffect(() => {
    if (!school) return;
    try { sessionStorage.setItem(key, JSON.stringify({ ...values, schoolId: school })); } catch { /* Memory only */ }
  }, [school, values]);

  function change(name: AcademicField | "schoolId", value: string) {
    const selectedTerm = name === "year" ? terms[calendar.years[value.slice(-4)] - 1] : undefined;
    setValues(changeSelection({ ...values, schoolId: school }, name, value, selectedTerm));
  }

  const visible = visibleFields(classroom, activeRows.length > 0);
  const annual = !configuring && !classroom && !!current;
  if (failed) return <section className={styles.placeholder} role="alert">
    <p>No se pudo consultar la información académica.</p>
    <button onClick={() => window.location.reload()}>Reintentar</button>
  </section>;
  if (!entries || (!institutionOnly && school && loaded?.id !== school)) return <p role="status">Consultando datos académicos…</p>;
  const directoryError = (!configuring && loadedCourses?.error) || (needsSubjects && loadedSubjects?.error);
  return (
    <AcademicContext.Provider value={filters}>
      <section className={styles.filters} data-annual={annual} aria-label="Contexto académico de consulta">
        <label>
          {selected?.logo ? <Image unoptimized src={selected.logo} alt="" width={22} height={22} /> : <School size={18} aria-hidden />}
          <select aria-label="Unidad educativa" title={selected?.name} value={school}
            onChange={e => change("schoolId", e.target.value)} disabled={active.length < 2}>
            {!selected && <option value="">Sin institución activa</option>}
            {active.map(item => (
              <option key={item.id} value={item.id}>
                {active.some(other => other.id !== item.id && other.name === item.name)
                  ? item.name + " · " + (item.sie || [item.town, item.id.slice(0, 6)].filter(Boolean).join(" · ")) : item.name}
              </option>
            ))}
          </select>
        </label>
        {selected && current && !configuring && controls.filter(control => visible.includes(control.id)).map(({ id, label, Icon, choices }) => (
          <label key={id}>
            <Icon size={18} aria-hidden />
            <select aria-label={label} value={filters[id]}
              onChange={e => change(id, e.target.value)} disabled={choices.length === 1}>
              {choices.map(option => <option key={option}>{option}</option>)}
            </select>
          </label>
        ))}
      </section>
      {!configuring && period && !loadedCourses ? <p role="status">Consultando cursos…</p> :
        school && needsSubjects && !loadedSubjects ? <p role="status">Consultando materias…</p> :
        directoryError ? <section className={styles.placeholder}>
          <p role="alert">{directoryError}</p>
          <button onClick={() => setAttempt(n => n + 1)}>Reintentar</button>
        </section> : configuring || current || (catalogPage && school) ? children : (
        <section className={styles.placeholder}>
          <h1>{school ? "Sin gestiones registradas" : "Sin instituciones activas"}</h1>
          {role === "admin" && (school ? <Link href="/gestiones">Crear la primera gestión</Link> :
            <Link href="/instituciones">Gestionar instituciones</Link>)}
        </section>
      )}
    </AcademicContext.Provider>
  );
}
