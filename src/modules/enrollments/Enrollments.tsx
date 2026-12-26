import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BookOpen, Check, ChevronLeft, ChevronRight, Plus, Search, Undo2, Users, X } from "lucide-react";
import type { WebRole } from "../auth/account";
import type { Course } from "../courses/catalog";
import type { Institution } from "../institutions/registry";
import { useAcademicFilters } from "../navigation/AcademicSelector";
import { terms } from "../periods/calendar";
import { profiles, roster } from "../students/directory";
import { normalizeName } from "../subjects/catalog";
import styles from "./enrollments.module.css";

type Preview = { student: string; course: string };
const pageSize = 7;
const groupLabel = (row: Course) => row.grade + ".º " + row.group + " · " + row.level + " · " + row.shift;

export function Enrollments({ role }: { role: WebRole }) {
  const { institution, year } = useAcademicFilters();
  if (!institution) return <section className={styles.empty}>
    <h1>Matrículas</h1><p>Sin institución activa.</p>
    {role === "admin" && <Link href="/instituciones">Gestionar instituciones</Link>}
  </section>;
  return <Directory key={institution.id + year + role} item={institution} admin={role === "admin"} />;
}

function Directory({ item, admin }: { item: Institution; admin: boolean }) {
  const { rows, year, term, catalog } = useAcademicFilters();
  const period = year.slice(-4);
  const active = rows.filter(row => row.active);
  const people = profiles(item);
  const existing = roster(item, period, terms.findIndex(value => value === term), rows);
  const [drafts, setDrafts] = useState<Preview[]>([]);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [subject, setSubject] = useState("");
  const [page, setPage] = useState(0);
  const [creating, setCreating] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const [studentId, setStudentId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => { if (creating) modal.current?.showModal(); }, [creating]);

  const subjects = (id: string) => catalog.filter(entry => entry.groups[period]?.includes(id));
  const student = people.find(person => person.id === studentId && person.active);
  const course = active.find(row => row.id === courseId);
  const candidates = people.filter(person => person.active && normalizeName(person.name).includes(normalizeName(search)));
  const duplicate = !!student && (terms.some((_, index) => roster(item, period, index, rows).has(student.id)) ||
    drafts.some(draft => draft.student === student.id));
  const lines = [
    ...drafts.flatMap(draft => {
      const person = people.find(entry => entry.id === draft.student && entry.active);
      const row = active.find(entry => entry.id === draft.course);
      return person && row && !existing.has(person.id) ? [{ person, row, preview: true }] : [];
    }),
    ...people.flatMap(person => {
      const row = existing.get(person.id);
      return row ? [{ person, row, preview: false }] : [];
    }),
  ];
  const results = lines.filter(({ person, row }) =>
    normalizeName(person.name).includes(normalizeName(query)) && (!group || row.id === group) &&
    (!subject || subjects(row.id).some(entry => entry.id === subject)));
  const current = Math.min(page, Math.max(0, Math.ceil(results.length / pageSize) - 1));
  const start = current * pageSize;
  function reset() {
    setQuery(""); setGroup(""); setSubject(""); setPage(0);
  }
  function open() {
    setStudentId(""); setSearch(""); setCourseId(active.find(row => row.id === group)?.id ?? "");
    setCreating(true);
  }

  return (
    <section className={styles.page}>
      <div className={styles.header}>
        <div><h1>Matrículas</h1><p>{item.name} · {year} · {term}</p></div>
        {admin && <button className={styles.primary} onClick={open}><Plus size={19} />Nueva matrícula</button>}
      </div>
      <p className={styles.note}>{admin ? "Simulación local. Las matrículas nuevas se descartan al salir de esta pantalla o cambiar de gestión o institución." : "Solo se muestra tu clase asignada. Datos de prueba."}</p>
      <div className={styles.card}>
        <div className={styles.tools}>
          <label><Search size={17} /><input aria-label="Buscar estudiante" type="search" placeholder="Buscar estudiante"
            value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} /></label>
          <select aria-label="Filtrar por curso" value={group} onChange={e => { setGroup(e.target.value); setPage(0); }}>
            <option value="">Todos los cursos</option>
            {rows.map(row => <option key={row.id} value={row.id}>{groupLabel(row)}</option>)}
          </select>
          <select aria-label="Filtrar por materia" value={subject} onChange={e => { setSubject(e.target.value); setPage(0); }}>
            <option value="">Todas las materias</option>
            {catalog.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
        </div>
        {results.length ? <ul className={styles.list}>
          {results.slice(start, start + pageSize).map(({ person, row, preview }) =>
            <li key={person.id}>
              <div className={styles.person}><span>{person.name.split(" ").slice(0,2).map(part => part[0]).join("")}</span>
                <div><strong>{person.name}</strong><small>{groupLabel(row)}{!row.active && " · Inactivo"}</small></div>
              </div>
              <div className={styles.tags}>
                {subjects(row.id).map(entry => <span key={entry.id}>{entry.name}</span>)}
                {!subjects(row.id).length && <small>Sin materias asignadas</small>}
              </div>
              {preview ? <button aria-label={"Deshacer matrícula de " + person.name}
                onClick={() => setDrafts(drafts.filter(draft => draft.student !== person.id))}><Undo2 size={16} />Deshacer</button> :
                <b><Check size={15} />Matriculado</b>}
            </li>)}
        </ul> : <div className={styles.empty}>
          <Users size={31} /><h2>{lines.length ? "Sin coincidencias" : "Sin matrículas en este periodo"}</h2>
          {!!lines.length && <button onClick={reset}>Limpiar filtros</button>}
        </div>}
        <footer><small role="status">{results.length ? start + 1 : 0}–{Math.min(start + pageSize, results.length)} de {results.length} matrículas</small>
          <button aria-label="Página anterior" disabled={!current} onClick={() => setPage(current - 1)}><ChevronLeft size={18} /></button>
          <button aria-label="Página siguiente" disabled={start + pageSize >= results.length} onClick={() => setPage(current + 1)}><ChevronRight size={18} /></button>
        </footer>
      </div>
      {admin && creating && <dialog ref={modal} aria-labelledby="enroll-title" onClose={() => setCreating(false)}>
        <div className={styles.header}><h2 id="enroll-title">Nueva matrícula</h2>
          <button aria-label="Cerrar" onClick={() => modal.current?.close()}><X size={19} /></button></div>
        <p>{item.name} · {year}</p>
        {!people.some(person => person.active) ? <p><Link href="/estudiantes">Registra un estudiante activo</Link> para continuar.</p> :
          !active.length ? <p><Link href="/cursos">Crea o reactiva un curso</Link> para continuar.</p> :
          <form onSubmit={event => {
            event.preventDefault();
            if (!student || !course || duplicate) return;
            setDrafts([{ student: student.id, course: course.id }, ...drafts]);
            reset(); modal.current?.close();
          }}>
            <label>Buscar por nombre<input type="search" value={search} onChange={e => { setSearch(e.target.value); setStudentId(""); }} /></label>
            <label>Estudiante<select value={studentId} required onChange={e => setStudentId(e.target.value)}>
              <option value="">{candidates.length ? "Seleccionar estudiante" : "Sin coincidencias"}</option>
              {candidates.map(person => <option key={person.id} value={person.id}>{person.name} · ••{person.identityNumber.slice(-2)}</option>)}
            </select></label>
            {duplicate && <p role="alert">Este estudiante ya tiene matrícula en la gestión {period}.</p>}
            <label>Curso, paralelo y turno<select value={courseId} required onChange={e => setCourseId(e.target.value)}>
              <option value="">Seleccionar curso</option>
              {active.map(row => <option key={row.id} value={row.id}>{groupLabel(row)}</option>)}
            </select></label>
            <div className={styles.preview}>
              <strong><BookOpen size={18} />Materias del curso</strong>
              {course && subjects(course.id).length ? <div className={styles.tags}>
                {subjects(course.id).map(entry => <span key={entry.id}>{entry.name}</span>)}
              </div> : <p>{course ? "Este grupo aún no tiene materias." : "Elige un curso para ver las materias que se asignarán."}</p>}
            </div>
            <p>La simulación se aplica a toda la gestión. Puedes deshacerla en el listado.</p>
            <footer><button type="button" onClick={() => modal.current?.close()}>Cancelar</button>
              <button className={styles.primary} disabled={!student || !course || duplicate}>Simular matrícula</button></footer>
          </form>}
      </dialog>}
    </section>
  );
}
