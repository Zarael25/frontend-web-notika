import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { BookOpen, Check, Pencil, Plus, Search, X } from "lucide-react";
import type { WebRole } from "../auth/account";
import { coursesFor, type Course } from "../courses/catalog";
import { saveRegistry, type Institution } from "../institutions/registry";
import { useAcademicFilters } from "../navigation/AcademicSelector";
import { delegatedSubject, normalizeName, withSubject, type Subject } from "./catalog";
import styles from "./subjects.module.css";

type Editor = { previous: Institution; initial?: Subject };

function groupName(row: Course) {
  return row.grade + ".º " + row.group + " · " + row.level + " · " + row.shift;
}

export function Subjects({ role }: { role: WebRole }) {
  const { institution, year } = useAcademicFilters();
  if (!institution) return <section className={styles.empty}>
    <h1>Materias</h1><p>Sin institución activa para consultar.</p>
    {role === "admin" && <Link href="/instituciones">Gestionar instituciones</Link>}
  </section>;
  return <Directory key={institution.id + year} item={institution} admin={role === "admin"} />;
}

function Directory({ item, admin }: { item: Institution; admin: boolean }) {
  const { rows, catalog, year, assignedCount } = useAcademicFilters();
  const period = year.slice(-4);
  const active = rows.filter(row => row.active);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [notice, setNotice] = useState("");
  const selected = active.some(row => row.id === filter) || filter === "none" ? filter : "";
  const results = catalog.map(subject => ({
    subject, groups: active.filter(row => subject.groups[period]?.includes(row.id)),
  })).filter(({ subject, groups }) => normalizeName(subject.name).includes(normalizeName(query)) &&
    (!selected || (selected === "none" ? !groups.length : groups.some(row => row.id === selected))));

  function reset() {
    setQuery("");
    setFilter("");
  }

  return (
    <section className={styles.page}>
      <div className={styles.header}>
        <div><h1>Materias</h1>
          <p>{item.name} · {year} · {admin ? "Catálogo de la institución" : "Solo tu clase asignada"}</p>
        </div>
        {admin && <button className={styles.primary} onClick={() => setEditor({ previous: item })}>
          <Plus size={18} />Nueva materia
        </button>}
      </div>
      {notice && <p role="status">{notice}</p>}
      {admin && !active.length && <p>Para asignar materias, <Link href="/cursos">crea o reactiva un curso</Link> de esta gestión.</p>}
      <div className={styles.card}>
        <div className={styles.tools}>
          <label><Search size={18} /><input aria-label="Buscar materia" type="search" value={query}
            placeholder="Buscar materia" onChange={e => setQuery(e.target.value)} /></label>
          <select aria-label="Filtrar por curso" value={selected} onChange={e => setFilter(e.target.value)}>
            <option value="">Todos los cursos</option>
            {active.map(row => <option key={row.id} value={row.id}>{groupName(row)}</option>)}
            <option value="none">Sin asignar</option>
          </select>
        </div>
        {results.length ? <ul className={styles.list}>
          {results.map(({ subject, groups }) => <li key={subject.id}>
            <div className={styles.name}><span><BookOpen size={21} /></span>
              <div><h2>{subject.name}</h2><p>{groups.length ? groups.length + (groups.length === 1 ? " curso" : " cursos") : "Sin asignar"}</p></div>
            </div>
            <div className={styles.tags}>
              {groups.map(row => <span key={row.id}>{groupName(row)}</span>)}
              {!groups.length && <p>Sin cursos activos en {period}</p>}
            </div>
            {admin && <button aria-label={"Gestionar " + subject.name} onClick={() => setEditor({ previous: item, initial: subject })}>
              <Pencil size={16} />Gestionar
            </button>}
          </li>)}
        </ul> : <div className={styles.empty}>
          <BookOpen size={32} />
          <h2>{catalog.length ? "Sin coincidencias" : admin ? "Aún no hay materias" : "Sin materias asignadas"}</h2>
          {!!catalog.length && <button onClick={reset}>Limpiar filtros</button>}
        </div>}
        <p className={styles.caption}>{results.length} de {catalog.length} · {assignedCount} {assignedCount === 1 ? "materia asignada" : "materias asignadas"} en {period}</p>
      </div>
      {admin && editor && <SubjectDialog editor={editor} year={period} close={() => setEditor(null)}
        saved={name => { reset(); setEditor(null); setNotice(name + " se guardó en este navegador."); }} />}
    </section>
  );
}

function SubjectDialog({ editor, year, close, saved }: {
  editor: Editor; year: string; close: () => void; saved: (name: string) => void;
}) {
  const { previous, initial } = editor;
  const modal = useRef<HTMLDialogElement>(null);
  const active = coursesFor(previous, year).filter(row => row.active);
  const delegated = year === "2026" && initial && delegatedSubject(previous)?.id === initial.id;
  const [ids, setIds] = useState(() => active.filter(row => initial?.groups[year]?.includes(row.id)).map(row => row.id));
  const [error, setError] = useState("");
  useEffect(() => { modal.current?.showModal(); }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    try {
      saveRegistry({ kind: "update", previous, item: withSubject(previous, year, name, ids, initial) });
      modal.current?.close();
      saved(name);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron guardar los cambios.");
    }
  }

  return (
    <dialog ref={modal} onClose={close} aria-labelledby="subject-title">
      <form onSubmit={submit}>
        <div className={styles.header}>
          <h2 id="subject-title">{initial ? "Gestionar materia" : "Nueva materia"}</h2>
          <button type="button" aria-label="Cerrar" onClick={() => modal.current?.close()}><X size={19} /></button>
        </div>
        <p>{previous.name} · Gestión {year}</p>
        <label className={styles.field}>Nombre de la materia
          <input name="name" required maxLength={90} defaultValue={initial?.name} placeholder="Ej. Física" onChange={() => setError("")} />
        </label>
        {initial && <p>El nombre se actualiza en todas las gestiones de esta institución.</p>}
        <fieldset>
          <legend>Cursos de {year} · {ids.length} {ids.length === 1 ? "seleccionado" : "seleccionados"}</legend>
          {active.map(row => <label key={row.id}>
            <input type="checkbox" checked={ids.includes(row.id)} onChange={e =>
              setIds(e.target.checked ? [...ids, row.id] : ids.filter(id => id !== row.id))} />
            {groupName(row)}
          </label>)}
          {!active.length && <p>Aún no hay cursos activos. Puedes guardar la materia sin asignar.</p>}
        </fieldset>
        {!!active.length && <p>Marca o desmarca grupos para cambiar solo las asignaciones de {year}.</p>}
        {delegated && active.some(row => row.id === "assigned") && !ids.includes("assigned") &&
          <p role="alert">Al retirar esta asignación, Luzmin perderá el acceso a su clase de prueba.</p>}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" onClick={() => modal.current?.close()}>Cancelar</button>
          <button className={styles.primary}><Check size={17} />Guardar materia</button>
        </footer>
      </form>
    </dialog>
  );
}
