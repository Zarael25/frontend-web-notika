import Link from "next/link";
import { listSchools, type School as SchoolRecord } from "../institutions/api";
import { loadCalendar } from "../periods/api";
import type { Calendar } from "../periods/calendar";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import { extras, type Institution } from "@/modules/institutions/registry";
import { calendarFor, orderedYears, terms } from "@/modules/periods/calendar";
import { useRegistry } from "@/modules/institutions/useRegistry";
import { coursesFor, gradeLabel, type Course } from "../courses/catalog";
import { delegatedSubject, subjectsFor, type Subject } from "../subjects/catalog";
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
  course?: Course;
  catalog: Subject[];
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

export function AcademicSelector({ configuring, classroom, role, children }: {
  configuring: boolean;
  classroom: boolean;
  role: WebAccount["role"];
  children: ReactNode;
}) {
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
    if (!school) return;
    let live = true;
    loadCalendar(school).then(calendar => { if (live) setLoaded({ id: school, calendar }); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [school]);
  const local = role === "admin" ? prototypes?.find(row => row.id === school) : undefined;
  const selected = remote && { ...remote, ...extras(local), calendar: loaded?.id === school ? loaded.calendar : undefined };
  const calendar = calendarFor(selected);
  const current = calendar.active;
  const signature = school + ":" + current + ":" + calendar.years[current];
  const years = orderedYears(calendar).map(year => "Gestión " + year);
  if (selected?.calendar && (school !== values.schoolId || signature !== values.signature)) {
    setValues({ schoolId: school, signature, year: current ? "Gestión " + current : "", term: terms[calendar.years[current] - 1] ?? "" });
  }
  const year = years.includes(values.year) ? values.year : years[0] ?? "";
  const period = year.slice(-4);
  const delegated = selected && role === "assistant" ? delegatedSubject(selected) : undefined;
  const rows = selected ? coursesFor(selected, period).filter(row =>
    role === "admin" || (delegated && row.id === "assigned" && row.active)) : [];
  const activeRows = rows.filter(row => row.active);
  const catalog = selected && role === "admin" ? subjectsFor(selected) : delegated && rows.length ? [delegated] : [];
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

  function change(name: string, value: string) {
    const next = { ...values, schoolId: school, [name]: value };
    if (name === "year") next.term = terms[calendar.years[value.slice(-4)] - 1];
    setValues(next);
  }

  if (failed) return <section className={styles.placeholder} role="alert">
    <p>No se pudo consultar el calendario académico.</p>
    <button onClick={() => window.location.reload()}>Reintentar</button>
  </section>;
  if (!entries || (school && loaded?.id !== school)) return <p role="status">Consultando gestiones…</p>;
  return (
    <AcademicContext.Provider value={filters}>
      <section className={styles.filters} aria-label="Contexto académico de consulta">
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
        {selected && current && !configuring && controls.slice(0, classroom && activeRows.length ? 5 : 2).map(({ id, label, Icon, choices }) => (
          <label key={id}>
            <Icon size={18} aria-hidden />
            <select aria-label={label} value={filters[id]}
              onChange={e => change(id, e.target.value)} disabled={choices.length === 1}>
              {choices.map(option => <option key={option}>{option}</option>)}
            </select>
          </label>
        ))}
      </section>
      {configuring || current ? children : (
        <section className={styles.placeholder}>
          <h1>{school ? "Sin gestiones registradas" : "Sin instituciones activas"}</h1>
          {role === "admin" && (school ? <Link href="/gestiones">Crear la primera gestión</Link> :
            <Link href="/instituciones">Gestionar instituciones</Link>)}
        </section>
      )}
    </AcademicContext.Provider>
  );
}
