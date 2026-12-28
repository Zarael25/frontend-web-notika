import { BlockDialog } from "./BlockDialog";
import { useSearchParams } from "next/navigation";
import { SubjectClasses } from "./SubjectClasses";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { BookOpen, Check, Pencil, Plus, Power, Search, X } from "lucide-react";
import type { WebRole } from "../auth/account";
import type { Course } from "../courses/catalog";
import type { Institution } from "../institutions/registry";
import { useAcademicFilters } from "../navigation/AcademicSelector";
import { saveSubject, toggleSubject, SubjectConflict, isColor } from "./api";
import { normalizeName, type Subject } from "./catalog";
import styles from "./subjects.module.css";

type Editor = { initial?: Subject; toggle?: boolean };
const palette = [
  ["Violeta","#7C3AED"], ["Azul","#2563EB"], ["Turquesa","#0891B2"], ["Verde","#059669"],
  ["Ámbar","#D97706"], ["Naranja","#EA580C"], ["Rojo","#DC2626"], ["Rosa","#DB2777"],
] as const;

function ink(color: string) {
  const [r,g,b] = [1,3,5].map(i => {
    const value = parseInt(color.slice(i,i+2),16) / 255;
    return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
  });
  return .2126*r + .7152*g + .0722*b > .179 ? "#000" : "#FFF";
}

function Badge({ color }: { color: string }) {
  return <span style={{ backgroundColor: color, color: ink(color) }} title={color}><BookOpen size={21} aria-hidden /></span>;
}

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
  const { rows, subjects: catalog, year, assignedCount, subjectSaved } = useAcademicFilters();
  const period = year.slice(-4);
  const active = rows.filter(row => row.active);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [filter, setFilter] = useState("");
  const [managing, setManaging] = useState(false);
  const params = useSearchParams();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [notice, setNotice] = useState("");
  const selected = active.some(row => row.id === filter) || filter === "none" ? filter : "";
  const results = catalog.map(subject => ({
    subject, groups: active.filter(row => subject.groups[period]?.includes(row.id)),
  })).filter(({ subject, groups }) => normalizeName(subject.name).includes(normalizeName(query)) &&
    (!status || subject.active === (status === "active")) &&
    (!selected || (selected === "none" ? !groups.length : groups.some(row => row.id === selected))));

  const opened = period && catalog.find(subject => subject.id === params.get("materia"));
  if (opened) return <SubjectClasses key={opened.id} subject={opened} year={period} schoolName={item.name}
    courses={rows} admin={admin} classId={params.get("clase")} saved={subjectSaved} />;

  function openSubject(id: string) {
    window.history.pushState(null, "", "?materia=" + id);
  }

  function reset() {
    setQuery("");
    setFilter("");
    setStatus("");
  }

  return (
    <section className={styles.page}>
      <div className={styles.header}>
        <div><h1>Materias</h1>
          <p>{item.name}{year && " · " + year} · {admin ? "Catálogo de la institución" : "Tus materias asignadas"}</p>
        </div>
        {admin && <div className={styles.catalogButtons}>
          <button onClick={() => setManaging(true)}>Grupos excluyentes</button>
          <button className={styles.primary} onClick={() => setEditor({})}>
          <Plus size={18} />Nueva materia
        </button></div>}
      </div>
      {notice && <p role="status">{notice}</p>}

      <div className={styles.card}>
        <div className={styles.tools}>
          <label><Search size={18} /><input aria-label="Buscar materia" type="search" value={query}
            placeholder="Buscar materia" onChange={e => setQuery(e.target.value)} /></label>
          {admin && <select aria-label="Filtrar por estado" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="">Todos los estados</option><option value="active">Activas</option><option value="inactive">Inactivas</option>
          </select>}
          {!!active.length && <select aria-label="Filtrar por curso" value={selected} onChange={e => setFilter(e.target.value)}>
            <option value="">Todos los cursos</option>
            {active.map(row => <option key={row.id} value={row.id}>{groupName(row)}</option>)}
            <option value="none">Sin asignar</option>
          </select>}
        </div>
        {results.length ? <ul className={styles.list}>
          {results.map(({ subject, groups }) => <li key={subject.id}>
            <div className={styles.name}><Badge color={subject.color} />
              <div><h2>{period ? <button className={styles.subjectLink}
                onClick={() => openSubject(subject.id)}>{subject.name}</button> : subject.name}</h2><p>{subject.active ? "Activa" : "Inactiva"} · {subject.color}</p></div>
            </div>
            <div className={styles.tags}>
              {groups.map(row => <span key={row.id}>{groupName(row)}</span>)}
              {!groups.length && <p>Sin cursos asignados{period && " en " + period}</p>}
            </div>
            <div className={styles.actions}>
              {period && <button onClick={() => openSubject(subject.id)}
                aria-label={"Clases de " + subject.name}>Clases</button>}
              {admin && <><button aria-label={"Editar " + subject.name} onClick={() => setEditor({ initial: subject })}>
                <Pencil size={16} />Editar
              </button>
              <button title={subject.active ? "Desactivar" : "Reactivar"}
                aria-label={(subject.active ? "Desactivar " : "Reactivar ") + subject.name}
                onClick={() => setEditor({initial:subject,toggle:true})}><Power size={17} /></button></>}
            </div>
          </li>)}
        </ul> : <div className={styles.empty}>
          <BookOpen size={32} />
          <h2>{catalog.length ? "Sin coincidencias" : admin ? "Aún no hay materias" : "Sin materias asignadas"}</h2>
          {!!catalog.length && <button onClick={reset}>Limpiar filtros</button>}
        </div>}
        <p className={styles.caption}>{results.length} de {catalog.length} materias{period && <> · {assignedCount} {assignedCount === 1 ? "asignada" : "asignadas"} en {period}</>}</p>
      </div>
      {admin && !period && <p>Crea una gestión académica para asignar clases.</p>}
      {admin && managing && <BlockDialog school={item.id} subjects={catalog} close={() => setManaging(false)} />}
      {admin && editor && <SubjectDialog editor={editor} item={item} catalog={catalog} close={() => setEditor(null)}
        saved={row => {
          subjectSaved(row);
          setNotice(row.name + " · " + (editor.toggle ? row.active ? "Materia reactivada" : "Materia desactivada" :
            editor.initial ? "Cambios guardados" : "Materia registrada"));
          reset();
          setEditor(null);
        }} />}
    </section>
  );
}

function SubjectDialog({ editor, item, catalog, close, saved }: {
  editor: Editor; item: Institution; catalog: Subject[]; close: () => void; saved: (row: Subject) => void;
}) {
  const { initial, toggle } = editor;
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(initial?.name ?? "");
  const [color, setColor] = useState(initial?.color ?? palette[0][1]);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState(false);
  const preview = isColor(color) ? color : initial?.color ?? palette[0][1];
  const action = toggle ? initial?.active ? "Desactivar" : "Reactivar" : initial ? "Editar" : "Nueva";
  useEffect(() => { dialog.current?.showModal(); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!toggle) {
      if (!normalizeName(name)) return setError("Escribe el nombre de la materia.");
      if (!isColor(color)) return setError("Usa un color de seis cifras hexadecimales, por ejemplo #2563EB.");
      const duplicate = catalog.find(row => row.id !== initial?.id && normalizeName(row.name) === normalizeName(name));
      if (duplicate) return setError(duplicate.active ? "Ya existe una materia con ese nombre." :
        "La materia ya existe. Puedes reactivarla desde el filtro de inactivas.");
    }
    setBusy(true);
    try {
      saved(toggle && initial ? await toggleSubject(initial) : await saveSubject(item.id, name, color, initial));
    } catch (cause) {
      setBusy(false);
      setConflict(cause instanceof SubjectConflict);
      setError(cause instanceof Error ? cause.message : "No se pudo guardar.");
    }
  }

  return <dialog ref={dialog} aria-labelledby="subject-title" onClose={close}
    onCancel={event => { if (busy) event.preventDefault(); }}>
    <form onSubmit={submit} onChange={() => { setError(""); setConflict(false); }}>
      <header className={styles.header}>
        <h2 id="subject-title">{action} materia</h2>
        <button type="button" disabled={busy} onClick={close} aria-label="Cerrar"><X size={18}/></button>
      </header>
      <p>{item.name} · Todas las gestiones</p>
      <div className={styles.preview}>
        <div className={styles.name}><Badge color={preview}/><strong>{name.trim() || "Nombre de la materia"}</strong></div>
      </div>
      {toggle && initial ? <p>{initial.active ?
        "Se conservarán las clases anteriores. Solo puedes desactivar una materia si no tiene matrículas activas." :
        "La materia volverá a estar disponible para nuevas clases."}</p> : <>
        <label className={styles.field}>Nombre de la materia
          <input required maxLength={160} placeholder="Ej. Diseño Gráfico" value={name} disabled={busy}
            onChange={e => setName(e.target.value)} />
        </label>
        <fieldset disabled={busy}>
          <legend>Color de la materia</legend>
          <div className={styles.palette}>
            {palette.map(([label, hex]) => <button key={hex} type="button" title={label}
              aria-label={label} aria-pressed={hex === color} style={{backgroundColor:hex,color:ink(hex)}}
              onClick={() => { setColor(hex); setError(""); setConflict(false); }}>
              {hex === color && <Check size={19}/>}
            </button>)}
          </div>
          <div className={styles.custom}>
            <label>Personalizado<input type="color" value={preview} aria-label="Color personalizado"
              onChange={e => setColor(e.target.value.toUpperCase())}/></label>
            <input aria-label="Código hexadecimal" maxLength={7} value={color} placeholder="#7C3AED"
              onChange={e => setColor(e.target.value.toUpperCase())}/>
          </div>
        </fieldset>
      </>}
      {error && <p role="alert">{error}</p>}
      {conflict && <button type="button" onClick={() => window.location.reload()}>Actualizar catálogo</button>}
      <footer>
        <button type="button" disabled={busy} onClick={close}>Cancelar</button>
        <button className={styles.primary} disabled={busy}>{busy ? "Guardando…" : toggle ? action : initial ? "Guardar cambios" : "Registrar materia"}</button>
      </footer>
    </form>
  </dialog>;
}
