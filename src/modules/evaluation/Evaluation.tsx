import { GradeNotices } from "./GradeNotices";
import Link from "next/link";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowRight, FlaskConical } from "lucide-react";
import type { Course } from "../courses/catalog";
import { useAcademicFilters } from "../navigation/AcademicSelector";
import { terms } from "../periods/calendar";
import { profiles, roster } from "../students/directory";
import { demoBook, type Book, type Workspace } from "./model";
import { annualLimits, type Annual } from "./annual";
import { SheetDestinations } from "./SheetDestinations";
import { ClassroomWork } from "./ClassroomWork";
import { SavedGradebook } from "./SavedGradebook";
import { GradeAudit } from "./GradeAudit";
import { appendEvents } from "./Audit";
import { Reports } from "./Reports";
import { Review } from "./Review";
import { checkApprovals } from "./reviewModel";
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
  actividades: ["Prácticos y exámenes", "calificaciones", "Libro de calificaciones"],
  calificaciones: ["Libro de calificaciones", "borradores", "Revisar cambios"],
  publicaciones: ["Revisión y sincronización", "calificaciones", "Libro de calificaciones"],
};
export function useClassBook() {
  const { institution, year, term, course, catalog, subject, rows } = useAcademicFilters();
  const state = useContext(Context)!;
  const people = useMemo(() => institution ? profiles(institution) : [], [institution]);
  const period = year.slice(-4);
  const schoolId = institution?.id;
  const [annual,setAnnual] = useState<Annual>();
  const [failed,setFailed] = useState("");
  useEffect(()=>{
    if (!schoolId || !period) return;
    let live=true;
    annualLimits(schoolId,period).then(data=>{if (live) {setAnnual(data);setFailed("");}})
      .catch(()=>{if (live) setFailed(schoolId+period);});
    return ()=>{live=false;};
  },[schoolId,period]);
  const limits=annual && annual.institutionId===schoolId && String(annual.academicYear)===period ? annual : undefined;
  const index = terms.findIndex(t => t === term);
  const selected = catalog.find(entry => entry.name === subject && course && entry.groups[period]?.includes(course.id));
  function context(row: Course, value: string) {
    const key = JSON.stringify([institution!.id, value, row.id, selected!.id, index]);
    const enrolled = roster();
    const students = people.filter(student => enrolled.has(student.id));
    const source = state.books[key] ?? demoBook(value, index, students, false);
    const cap = (id:string, fallback:number) => limits && !limits.mixed && value===period ?
      (id==="tp"?limits.practice:id==="ex"?limits.exam:fallback) : fallback;
    const book = {...source,
      categories:source.categories.map(c=>({...c,max:cap(c.id,c.max)})),
      activities:source.activities.map(t=>({...t,max:cap(t.category,t.max)})),
    };
    return { key, courseId:row.id, label: row.grade + ".º " + row.group + " · " + row.level + " · " + row.shift,
      book, students };
  }
  const current = institution && course && selected ? context(course, period) : undefined;
  return { current, context, selected, institution, period, term, subject, rows, state, limits, failed:!!schoolId && failed===schoolId+period };
}

export function Evaluation({ page, action, metric, admin }: {
  page: keyof typeof pages; editable: boolean; action?: string; metric?: string; admin: boolean;
}) {
  const { current, context, selected, institution, period, term, subject, rows, state, limits, failed } = useClassBook();
  const [heading, next, label] = pages[page];
  const title = !admin && page === "importaciones" ? "Consulta de Classroom" : heading;
  if (!institution || !current || !selected) return <div className={s.empty}>
    <h1>{title}</h1>
    <p>{admin ? "Selecciona una institución con un curso activo y una materia asignada." : "No hay una clase activa asignada a tu cuenta."}</p>
    {admin && <Link href="/materias">Revisar materias</Link>}
  </div>;

  const scope={id:institution.id,year:period,courseId:current.courseId,subjectId:selected.id,ordinal:terms.findIndex(t=>t===term)+1};
  if(page==="notificaciones" || page==="comunicados")return admin?<section className={s.page}>
    <div className={s.header}><div><h1>{title}</h1><p>{subject} · {current.label} · {term}</p></div>
      <Link href={"/"+next}>{label}<ArrowRight size={17}/></Link></div>
    <GradeNotices scope={scope} mode={page==="comunicados"?"announcement":"send"} action={page==="notificaciones"?action:undefined}/>
  </section>:<p>Solo el administrador puede preparar avisos.</p>;
  if (failed || limits?.mixed) return <div className={s.empty}><h1>{title}</h1>
    <p role="alert">{failed ? "No se pudieron verificar los máximos de la gestión." : "Hay máximos distintos en esta gestión. El administrador debe unificarlos en Categorías."}</p>
    {admin && <Link href="/categorias">Revisar categorías</Link>}</div>;
  if (!limits) return <p role="status">Consultando máximos de la gestión…</p>;
  if((page==="borradores" || page==="publicaciones") && admin)return <section className={s.page}>
    <div className={s.header}><div><h1>{title}</h1><p>{subject} · {current.label} · {term}</p></div>
      <Link href="/importaciones">Importaciones<ArrowRight size={17}/></Link></div>
    {page==="publicaciones" && <GradeNotices scope={scope} mode="publications"/>}
    <SheetDestinations reviewOnly key={[institution.id,period,current.courseId,selected.id,term].join(":")}
      school={institution.id} year={period} course={current.courseId} subject={selected.id} ordinal={terms.findIndex(t=>t===term)+1}/>
  </section>;
  if(page==="auditoria")return admin?<section className={s.page}>
    <div className={s.header}><div><h1>{title}</h1><p>{subject} · {current.label} · {term}</p></div>
      <Link href="/calificaciones">Calificaciones<ArrowRight size={17}/></Link></div>
    <GradeAudit key={[institution.id,period,current.courseId,selected.id,term].join(":")}
      school={institution.id} year={period} course={current.courseId} subject={selected.id} ordinal={terms.findIndex(t=>t===term)+1}/>
  </section>:<p role="alert">Auditoría reservada al administrador.</p>;
  if(page==="calificaciones" || page==="actividades" || page==="comparacion") return <section className={s.page}>
    <div className={s.header}><div><h1>{title}</h1><p>{subject} · {current.label} · {term}</p></div>
      <Link href={page!=="calificaciones"?"/calificaciones":"/actividades"}>
        {page!=="calificaciones"?"Libro de calificaciones":"Actividades"}<ArrowRight size={17}/></Link>
    </div>
    <SavedGradebook key={[current.key,page,metric,admin].join(":")} school={institution.id} year={period}
      course={current.courseId} subject={selected.id} label={subject+" · "+current.label+" · "+period}
      ordinal={terms.findIndex(t=>t===term)+1} admin={admin} comparison={page==="comparacion"} activities={page==="actividades"} pending={metric==="pending"}/>
  </section>;
  const classroom = admin && page==="importaciones" ?
    <ClassroomWork key={[institution.id,period,current.courseId,selected.id,term].join(":")} label={subject+" · "+current.label+" · "+period} school={institution.id} year={period} course={current.courseId} subject={selected.id}
      ordinal={terms.findIndex(t=>t===term)+1}/> : null;
  const targets = rows.filter(row => row.active && selected.groups[period]?.includes(row.id)).map(row => context(row, period));
  const workspace: Workspace = { book: current.book, students: current.students, keyId: current.key, targets,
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
    {admin && page==="importaciones" && <SheetDestinations key={[institution.id,period,current.courseId,selected.id,term].join(":")} school={institution.id} year={period} course={current.courseId} subject={selected.id} ordinal={terms.findIndex(t=>t===term)+1}/>}
    {classroom}
    {!(admin && page==="importaciones") && <>
    <p className={s.note}><FlaskConical size={17} />Simulación en esta pestaña. Al recargar se descartan los cambios. No se envían avisos.</p>
    {page === "reportes" || page === "exportaciones" ?
        <Reports {...workspace} admin={admin} exporting={page === "exportaciones"} context={[institution.name, period, term, current.label, subject]} /> :
      page === "borradores" ? <Review {...workspace} admin={admin} /> :
      page === "importaciones" ? <Imports {...workspace} admin={admin} /> :
      <Publications admin={admin} {...workspace} />}
    </>}
  </section>;
}

