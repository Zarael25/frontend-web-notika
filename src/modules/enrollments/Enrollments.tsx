import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRightLeft, BookOpen, ChevronLeft, ChevronRight, Plus, Search, Users, X } from "lucide-react";
import type { WebRole } from "../auth/account";
import type { Course } from "../courses/catalog";
import type { Institution } from "../institutions/registry";
import { useAcademicFilters } from "../navigation/AcademicSelector";
import { listAnnual, saveAnnual, type AnnualStudent } from "./api";
import { normalizeName } from "../subjects/catalog";
import styles from "./enrollments.module.css";


const pageSize = 7;
const groupLabel = (row: Course) => row.grade + ".º " + row.group + " · " + row.level + " · " + row.shift;

export function Enrollments({ role }: { role: WebRole }) {
  const { institution, year } = useAcademicFilters();
  if (!institution) return <section className={styles.empty}>
    <h1>Matrículas</h1><p>Sin institución activa.</p>
    {role === "admin" && <Link href="/instituciones">Gestionar instituciones</Link>}
  </section>;
  if (role !== "admin") return <section className={styles.empty}><h1>Matrículas</h1>
    <p>Consulta las listas de tus clases autorizadas en Materias.</p><Link href="/materias">Ver materias</Link></section>;
  return <Directory key={institution.id + year} item={institution} />;
}

function Directory({ item }: { item: Institution }) {
  const { rows, year, catalog, courseSaved } = useAcademicFilters();
  const period = year.slice(-4);
  const active = rows.filter(row => row.active);
  const [people, setPeople] = useState<AnnualStudent[]>([]);
  const [attempt, reload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [subject, setSubject] = useState("");
  const [page, setPage] = useState(0);
  const [creating, setCreating] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const [studentId, setStudentId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [search, setSearch] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    let current = true;
    listAnnual(item.id, period).then(data => { if (current) setPeople(data); })
      .catch(e => { if (current) setError(e.message); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [item.id, period, attempt]);
  useEffect(() => { if (creating) modal.current?.showModal(); }, [creating]);

  const subjects = (id: string) => catalog.filter(entry => entry.groups[period]?.includes(id));
  const label = (id: string) => {
    const row = rows.find(course => course.id === id);
    return row ? groupLabel(row) + (row.active ? "" : " · Inactivo") : "Curso no disponible";
  };
  const matches = (person: AnnualStudent, text: string) =>
    normalizeName(person.displayName + " " + person.studentCode).includes(normalizeName(text));
  const student = people.find(person => person.studentId === studentId);
  const course = active.find(row => row.id === courseId);
  const candidates = people.filter(person => matches(person, search));
  const transfer = !!student?.courseId;
  const duplicate = transfer && student?.courseId === courseId;
  const lines = people.filter(person => person.courseId);
  const results = lines.filter(person => matches(person, query) && (!group || person.courseId === group) &&
    (!subject || subjects(person.courseId!).some(entry => entry.id === subject)));
  const current = Math.min(page, Math.max(0, Math.ceil(results.length / pageSize) - 1));
  const start = current * pageSize;

  function reset() {
    setQuery(""); setGroup(""); setSubject(""); setPage(0);
  }
  function refresh() {
    setError(""); setNotice(""); setLoading(true); reload(n => n + 1);
  }
  function open(person?: AnnualStudent) {
    setError(""); setNotice(""); setStudentId(person?.studentId ?? ""); setSearch(""); setConfirmed(false);
    setCourseId(!person && active.some(row => row.id === group) ? group : "");
    setCreating(true);
  }
  function close() {
    if (busy) return;
    setCreating(false); setError("");
  }
  async function save() {
    if (busy || !student || !course || duplicate || transfer !== confirmed) return;
    setBusy(true); setError("");
    try {
      const data = await saveAnnual(item.id, period, student, course.id, confirmed);
      setPeople(data);
      const counts = new Map<string, number>();
      for (const row of data) if (row.courseId) counts.set(row.courseId, (counts.get(row.courseId) ?? 0) + 1);
      for (const row of rows) {
        const enrollmentCount = counts.get(row.id) ?? 0;
        if (row.enrollmentCount !== enrollmentCount) courseSaved({ ...row, enrollmentCount });
      }
      reset(); setGroup(course.id); setCreating(false);
      const number = data.find(person => person.studentId === student.studentId)?.listNumber;
      setPage(Math.floor(((number ?? 1) - 1) / pageSize));
      setNotice((transfer ? "Traslado confirmado" : "Matrícula registrada") + " · " +
        student.displayName + " · " + groupLabel(course) + " · Nº " + number);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar la matrícula.");
    } finally { setBusy(false); }
  }

  return <section className={styles.page}>
    <div className={styles.header}>
      <div><h1>Matrículas</h1><p>{item.name} · {year}</p></div>
      <div className={styles.header}>
        <button disabled={loading} onClick={refresh}>Actualizar</button>
        <button disabled={loading || !!error} className={styles.primary} onClick={() => open()}>
          <Plus size={19} />Nueva matrícula</button>
      </div>
    </div>
    <p className={styles.note}>La matrícula asigna el curso de origen. La inscripción en materias y especialidades se gestiona por separado.</p>
    {notice && <p className={styles.preview} role="status">{notice}</p>}
    {!creating && error && <p role="alert">{error}</p>}
    {loading ? <p role="status">Consultando matrículas…</p> : !creating && error ? null :
      <div className={styles.card}>
        <div className={styles.tools}>
          <label><Search size={17} /><input aria-label="Buscar estudiante" type="search" placeholder="Nombre o código"
            value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} /></label>
          <select aria-label="Filtrar por curso" value={group} onChange={e => { setGroup(e.target.value); setPage(0); }}>
            <option value="">Todos los cursos</option>
            {rows.map(row => <option key={row.id} value={row.id}>{label(row.id)}</option>)}
          </select>
          <select aria-label="Filtrar por materia del curso" value={subject} onChange={e => { setSubject(e.target.value); setPage(0); }}>
            <option value="">Materias del curso</option>
            {catalog.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
        </div>
        {results.length ? <ul className={styles.list}>
          {results.slice(start, start + pageSize).map(person =>
            <li key={person.studentId}>
              <div className={styles.person}><span>{person.listNumber}</span>
                <div><strong>{person.displayName}</strong><small>{person.studentCode}{!person.active && " · Cuenta inactiva"}</small></div>
              </div>
              <div>{label(person.courseId!)}
                {!!person.transfers.length && <details><summary>Historial de traslados</summary>
                  {person.transfers.map((t, index) => <small key={index}>
                    {new Date(t.at).toLocaleDateString("es-BO")} · {label(t.fromCourseId)} → {label(t.toCourseId)}
                  </small>)}</details>}
              </div>
              <button onClick={() => open(person)}><ArrowRightLeft size={16} />Trasladar</button>
            </li>)}
        </ul> : <div className={styles.empty}>
          <Users size={31} /><h2>{lines.length ? "Sin coincidencias" : "Sin matrículas en esta gestión"}</h2>
          {!!lines.length && <button onClick={reset}>Limpiar filtros</button>}
        </div>}
        <footer><small role="status">{results.length ? start + 1 : 0}–{Math.min(start + pageSize, results.length)} de {results.length} matrículas</small>
          <button aria-label="Página anterior" disabled={!current} onClick={() => setPage(current - 1)}><ChevronLeft size={18} /></button>
          <button aria-label="Página siguiente" disabled={start + pageSize >= results.length} onClick={() => setPage(current + 1)}><ChevronRight size={18} /></button>
        </footer>
      </div>}
    {creating && <dialog ref={modal} aria-labelledby="enroll-title" onCancel={e => { e.preventDefault(); close(); }}>
      <div className={styles.header}><h2 id="enroll-title">{transfer ? "Trasladar estudiante" : "Nueva matrícula"}</h2>
        <button disabled={busy} aria-label="Cerrar" onClick={close}><X size={19} /></button></div>
      <p>{item.name} · {year}</p>
      {!people.length ? <p><Link href="/estudiantes">Registra un estudiante</Link> para continuar.</p> :
        !active.length ? <p><Link href="/cursos">Crea o reactiva un curso</Link> para continuar.</p> :
        <form onSubmit={e => { e.preventDefault(); void save(); }}>
          <label>Buscar por nombre o código<input type="search" disabled={busy} value={search} onChange={e => {
            setSearch(e.target.value); setStudentId(""); setConfirmed(false); setError("");
          }} /></label>
          <label>Estudiante<select disabled={busy} value={studentId} required onChange={e => {
            setStudentId(e.target.value); setConfirmed(false); setError("");
          }}>
            <option value="">{candidates.length ? "Seleccionar estudiante" : "Sin coincidencias"}</option>
            {candidates.map(person => <option key={person.studentId} value={person.studentId}>
              {person.displayName} · {person.studentCode}{person.courseId && " · Matriculado"}
            </option>)}
          </select></label>
          {student && !student.active && <p>La cuenta seguirá inactiva.</p>}
          {student?.courseId && <p>Origen · {label(student.courseId)}</p>}
          <label>{transfer ? "Destino" : "Curso, paralelo y turno"}<select disabled={busy} value={courseId} required onChange={e => {
            setCourseId(e.target.value); setConfirmed(false); setError("");
          }}>
            <option value="">Seleccionar curso</option>
            {active.map(row => <option key={row.id} value={row.id}>{groupLabel(row)}</option>)}
          </select></label>
          {duplicate && <p role="alert">Ya tiene matrícula en este curso.</p>}
          {course && !duplicate && <div className={styles.preview}>
            <strong><BookOpen size={18} />{groupLabel(course)}</strong>
            <p>Materias disponibles sin inscripción automática</p>
            <div className={styles.tags}>{subjects(course.id).map(entry => <span key={entry.id}>{entry.name}</span>)}</div>
            {!subjects(course.id).length && <p>Sin materias configuradas.</p>}
            {transfer && <label className={styles.confirm}>
              <input type="checkbox" checked={confirmed} disabled={busy} onChange={e => setConfirmed(e.target.checked)} />
              Confirmo el traslado y el cierre de las inscripciones del curso anterior. Se conservarán las notas y el historial.
            </label>}
          </div>}
          {error && <p role="alert">{error}</p>}
          <footer><button type="button" disabled={busy} onClick={close}>Cancelar</button>
            <button className={styles.primary} disabled={busy || !student || !course || duplicate || transfer !== confirmed}>
              {busy ? "Guardando…" : transfer ? "Confirmar traslado" : "Matricular"}</button></footer>
        </form>}
    </dialog>}
  </section>;
}
