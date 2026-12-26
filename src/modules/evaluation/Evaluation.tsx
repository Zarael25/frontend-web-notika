import Link from "next/link";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { ArrowRight, FlaskConical } from "lucide-react";
import { coursesFor, hasSampleSubjects, type Course } from "../courses/catalog";
import { useAcademicFilters } from "../navigation/AcademicSelector";
import { orderedYears, calendarFor, terms } from "../periods/calendar";
import { profiles, roster } from "../students/directory";
import { demoBook, type Book, type Workspace } from "./model";
import { Settings } from "./Settings";
import { Gradebook } from "./Gradebook";
import { Audit, appendEvents } from "./Audit";
import { Reports } from "./Reports";
import { Notices } from "./Notices";
import { Review } from "./Review";
import { checkApprovals } from "./reviewModel";
import { Comparison } from "./Comparison";
import { Imports } from "./Imports";
import { Publications } from "./Publications";
import s from "./evaluation.module.css";

type Books = Record<string, Book>;
const Context = createContext<{ books: Books; update: (changes: Books) => void } | null>(null);

export function EvaluationProvider({ children }: { children: ReactNode }) {
  const [books, setBooks] = useState<Books>({});
  return <Context.Provider value={{ books, update: changes => setBooks(old => {
    const next = { ...old };
    for (const [key, book] of Object.entries(changes)) next[key] = checkApprovals(book);
    return next;
  }) }}>
    {children}
  </Context.Provider>;
}

export function useRecentAudit(school: string, year: string, term: string) {
  const { books } = useContext(Context)!;
  return Object.entries(books).flatMap(([key,book]) => {
    const [institution,period,,,index] = JSON.parse(key);
    return institution === school && period === year.slice(-4) && terms[index] === term ? book.audit ?? [] : [];
  }).sort((a,b) => b.time.localeCompare(a.time));
}

const pages = {
  auditoria: ["Historial de acciones", "borradores", "Revisar cambios"],
  reportes: ["Reportes de calificaciones", "exportaciones", "Exportaciones"],
  exportaciones: ["Exportaciones", "reportes", "Ver reportes"],
  notificaciones: ["Avisos de calificaciones", "comunicados", "Comunicados"],
  comunicados: ["Comunicados", "notificaciones", "Avisos de calificaciones"],
  borradores: ["Revisión de cambios", "publicaciones", "Sincronización"],
  importaciones: ["Importar desde Classroom", "comparacion", "Comparar notas"],
  comparacion: ["Comparación con Classroom", "importaciones", "Importaciones"],
  categorias: ["Categorías y ponderaciones", "actividades", "Actividades"],
  actividades: ["Prácticos y exámenes", "calificaciones", "Libro de calificaciones"],
  calificaciones: ["Libro de calificaciones", "borradores", "Revisar cambios"],
  publicaciones: ["Revisión y sincronización", "calificaciones", "Libro de calificaciones"],
};
export function useClassBook() {
  const { institution, year, term, course, catalog, subject, rows } = useAcademicFilters();
  const state = useContext(Context)!;
  const people = useMemo(() => institution ? profiles(institution) : [], [institution]);
  const period = year.slice(-4);
  const index = terms.findIndex(t => t === term);
  const selected = catalog.find(entry => entry.name === subject && course && entry.groups[period]?.includes(course.id));
  function context(row: Course, value: string) {
    const key = JSON.stringify([institution!.id, value, row.id, selected!.id, index]);
    const enrolled = roster(institution!, value, index, [row]);
    const students = people.filter(student => enrolled.has(student.id));
    const seed = selected!.id.startsWith("sample-") && hasSampleSubjects(institution!.id, value, row.id);
    return { key, label: row.grade + ".º " + row.group + " · " + row.level + " · " + row.shift,
      book: state.books[key] ?? demoBook(value, index, students, seed), students };
  }
  const current = institution && course && selected ? context(course, period) : undefined;
  return { current, context, selected, institution, period, term, subject, rows, state };
}

export function Evaluation({ page, action, metric, admin, editable }: {
  page: keyof typeof pages; editable: boolean; action?: string; metric?: string; admin: boolean;
}) {
  const { current, context, selected, institution, period, term, subject, rows, state } = useClassBook();
  const [heading, next, label] = pages[page];
  const title = !admin && page === "importaciones" ? "Consulta de Classroom" : heading;
  if (!institution || !current || !selected) return <div className={s.empty}>
    <h1>{title}</h1>
    <p>{admin ? "Selecciona una institución con un curso activo y una materia asignada." : "No hay una clase activa asignada a tu cuenta."}</p>
    {admin && <Link href="/materias">Revisar materias</Link>}
  </div>;

  const targets = rows.filter(row => row.active && selected.groups[period]?.includes(row.id)).map(row => context(row, period));
  const history = admin ? orderedYears(calendarFor(institution)).filter(y => y < period).flatMap(y =>
    coursesFor(institution, y).filter(row => selected.groups[y]?.includes(row.id)).map(row => {
      const entry = context(row, y);
      return { ...entry, label: y + " · " + entry.label };
    })) : [];
  const workspace: Workspace = { book: current.book, students: current.students, keyId: current.key, targets, history,
    update(changes, events) {
      if (events?.length) {
        for (const [key, book] of Object.entries(changes)) {
          const group = targets.find(t => t.key === key)?.label ?? current.label;
          changes[key] = appendEvents(book, events, admin ? "admin" : "assistant", subject + " · " + group);
        }
      }
      state.update(changes);
    }
  };
  return <section className={s.page} key={current.key + page}>
    <div className={s.header}><div><h1>{title}</h1><p>{subject} · {current.label} · {term}</p></div>
      {(page !== "reportes" || admin) && <Link href={"/" + next}>{label}<ArrowRight size={17} /></Link>}
    </div>
    <p className={s.note}><FlaskConical size={17} />Simulación en esta pestaña. Al recargar se descartan los cambios. No se envían avisos.</p>
    {page === "categorias" || page === "actividades" ?
      <Settings {...workspace} mode={page} quick={action === "crear"} /> :
      page === "auditoria" ? <Audit entries={current.book.audit ?? []} /> :
      page === "calificaciones" ? <Gradebook editable={editable} {...workspace} pending={metric === "pending"} /> :
      page === "reportes" || page === "exportaciones" ?
        <Reports {...workspace} admin={admin} exporting={page === "exportaciones"} context={[institution.name, period, term, current.label, subject]} /> :
      page === "notificaciones" || page === "comunicados" ?
        <Notices key={action} {...workspace} admin={admin} grades={page === "notificaciones"} subject={subject}
          initial={action?.startsWith("aviso-") ? action.slice(6) : ""} /> :
      page === "borradores" ? <Review {...workspace} admin={admin} /> :
      page === "comparacion" ? <Comparison book={current.book} students={current.students} /> :
      page === "importaciones" ? <Imports {...workspace} admin={admin} /> :
      <Publications admin={admin} {...workspace} />}
  </section>;
}

