import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { TeacherSubjects } from "./TeacherSubjects";
import Link from "next/link";
import { Pencil, Plus, Power, Presentation, RefreshCw, Search, X } from "lucide-react";
import { useAcademicFilters } from "../navigation/AcademicSelector";
import { ChangedTeacher, listTeachers, saveTeacher, toggleTeacher, type Teacher } from "./api";
import styles from "../courses/courses.module.css";
import local from "./teachers.module.css";

type Editor = { teacher?: Teacher; toggle?: boolean };
const normalize = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase("es")
  .normalize("NFD").replace(/\p{M}/gu, "");
const message = (error: unknown) => error instanceof Error ? error.message : "No se pudo completar la operación.";

export function Teachers() {
  const { institution } = useAcademicFilters();
  const [attempt, retry] = useState(0);
  if (!institution) return <section className={styles.card}>
    <h1>Profesores</h1><p>Necesitas una institución activa para registrar profesores.</p>
    <Link href="/instituciones">Gestionar instituciones</Link>
  </section>;
  return <Directory key={institution.id + ":" + attempt} school={institution.id} name={institution.name}
    reload={() => retry(n => n + 1)} />;
}

function Directory({ school, name, reload }: { school: string; name: string; reload: () => void }) {
  const params = useSearchParams();
  const { year } = useAcademicFilters();
  const [rows, setRows] = useState<Teacher[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let live = true;
    listTeachers(school).then(list => { if (live) setRows(list); })
      .catch(cause => { if (live) setError(message(cause)); });
    return () => { live = false; };
  }, [school]);
  if (error) return <div className={styles.empty}><p role="alert">{error}</p><button onClick={reload}>Reintentar</button></div>;
  if (!rows) return <p role="status">Consultando profesores…</p>;

  const names = new Map<string, number>();
  for (const row of rows) {
    const key = normalize(row.displayName);
    names.set(key, (names.get(key) ?? 0) + 1);
  }
  const opened = rows.find(row => row.id === params.get("profesor"));
  if (opened) return <TeacherSubjects key={opened.id + year} teacher={opened} schoolName={name}
    homonym={(names.get(normalize(opened.displayName)) ?? 0) > 1} />;
  const open = (id: string) => window.history.pushState(null, "", "/profesores?profesor=" + id);
  const visible = rows.filter(row => (!status || row.active === (status === "active")) &&
    normalize(row.displayName).includes(normalize(query))).sort((a, b) => a.displayName.localeCompare(b.displayName, "es"));
  function reset() { setQuery(""); setStatus(""); }
  function saved(row: Teacher) {
    setRows(previous => [...(previous ?? []).filter(item => item.id !== row.id), row]);
    setNotice(row.displayName + " · " + (editor?.toggle ? row.active ? "Profesor reactivado" : "Profesor desactivado" :
      editor?.teacher ? "Cambios guardados" : "Profesor registrado"));
    setEditor(null);
    reset();
  }
  return <section className={styles.page + " " + local.directory}>
    <header className={styles.header}>
      <div><h1>Profesores</h1><p>{name} · Directorio institucional</p></div>
      <button className={styles.primary} onClick={() => setEditor({})}><Plus size={19}/>Nuevo profesor</button>
    </header>
    {notice && <p role="status">{notice}</p>}
    <div className={styles.card}>
      <div className={styles.tools}>
        <label><Search size={18}/><input type="search" placeholder="Buscar profesor" aria-label="Buscar profesor"
          value={query} onChange={e => setQuery(e.target.value)}/></label>
        <select aria-label="Filtrar por estado" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">Todos los estados</option><option value="active">Activos</option><option value="inactive">Inactivos</option>
        </select>
        <button aria-label="Actualizar lista" title="Actualizar lista" onClick={reload}><RefreshCw size={17}/></button>
      </div>
      {visible.length ? <table aria-label="Profesores de la institución">
        <thead><tr><th>Nombre completo</th><th>Estado</th><th>Acciones</th></tr></thead>
        <tbody>{visible.map(row => {
          const words = row.displayName.split(" ");
          const initials = (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
          const homonym = (names.get(normalize(row.displayName)) ?? 0) > 1;
          const label = row.displayName + (homonym ? " · " + row.id.slice(-6) : "");
          const action = row.active ? "Desactivar" : "Reactivar";
          return <tr key={row.id}>
            <th scope="row"><div className={local.name}><span aria-hidden>{initials}</span>
              <div><button className={local.open} aria-label={"Materias de " + label}
                onClick={() => open(row.id)}>{row.displayName}</button>{homonym && <em>Ficha · {row.id.slice(-6)}</em>}</div></div></th>
            <td><b data-active={row.active}>{row.active ? "Activo" : "Inactivo"}</b></td>
            <td><div className={styles.actions}>
              <button aria-label={"Ver materias de " + label} onClick={() => open(row.id)}>Materias</button>
              <button title="Editar" aria-label={"Editar " + label} onClick={() => setEditor({teacher:row})}><Pencil size={17}/></button>
              <button title={action} aria-label={action + " " + label} onClick={() => setEditor({teacher:row,toggle:true})}><Power size={17}/></button>
            </div></td>
          </tr>;
        })}</tbody>
      </table> : <div className={styles.empty}><Presentation size={34}/>
        <h2>{rows.length ? "Sin coincidencias" : "Aún no hay profesores registrados"}</h2>
        {rows.length ? <button onClick={reset}>Limpiar filtros</button> :
          <p>Registra al primer profesor para poder asignarle clases.</p>}
      </div>}
      <p className={styles.caption}>{visible.length} de {rows.length} profesores · {rows.filter(row => row.active).length} activos</p>
    </div>
    {editor && <TeacherDialog {...{editor, rows, school, name, saved, reload}} close={() => setEditor(null)}/>}
  </section>;
}

function TeacherDialog({ editor, rows, school, name, close, saved, reload }: {
  editor: Editor; rows: Teacher[]; school: string; name: string; close: () => void;
  saved: (row: Teacher) => void; reload: () => void;
}) {
  const {teacher, toggle} = editor;
  const dialog = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState(teacher?.displayName ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [stale, setStale] = useState(false);
  const action = toggle ? teacher?.active ? "Desactivar" : "Reactivar" : teacher ? "Editar" : "Nuevo";
  const sameName = rows.find(row => row.id !== teacher?.id && normalize(row.displayName) === normalize(value));
  useEffect(() => { dialog.current?.showModal(); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || stale) return;
    if (!toggle && !value.trim()) return setError("Escribe el nombre completo.");
    setError("");
    setBusy(true);
    try {
      saved(toggle && teacher ? await toggleTeacher(teacher) : await saveTeacher(school,value,teacher));
    } catch (cause) {
      setBusy(false);
      setStale(cause instanceof ChangedTeacher);
      setError(message(cause));
    }
  }

  return <dialog ref={dialog} aria-labelledby="teacher-title" onClose={close}
    onCancel={event => { if (busy) event.preventDefault(); }}>
    <form onSubmit={submit}>
      <header className={styles.header}><h2 id="teacher-title">{action} profesor</h2>
        <button type="button" disabled={busy} onClick={close} aria-label="Cerrar"><X size={18}/></button></header>
      <p>{name}</p>
      {toggle && teacher ? <>
        <h3 className={local.notice}>{teacher.displayName} · Ficha {teacher.id.slice(-6)}</h3>
        <p>{teacher.active ? "Se conservarán sus clases anteriores. No podrás asignarle clases nuevas mientras esté inactivo." :
          "Volverás a poder asignarle clases en esta institución."}</p>
      </> : <>
        <label className={local.field}>Nombre completo
          <input required maxLength={160} placeholder="Ej. Andrea Flores" value={value} disabled={busy || stale}
            onChange={e => { setValue(e.target.value); setError(""); }}/>
        </label>
        <p>{teacher ? "El cambio se aplica a todas las gestiones de esta institución." :
          "Esta ficha permite asignar clases. El profesor no recibe una cuenta de acceso."}</p>
        {sameName && <div className={local.notice}><p>Ya hay una ficha {sameName.active ? "activa" : "inactiva"} con ese nombre.
          {!sameName.active && " Puedes reactivarla desde la lista."}</p>
          <label><input key={normalize(value)} type="checkbox" required disabled={busy || stale}/>Es otra persona con el mismo nombre</label>
        </div>}
      </>}
      {error && <p role="alert">{error}</p>}
      <footer><button type="button" disabled={busy} onClick={close}>Cancelar</button>
        {stale ? <button type="button" className={styles.primary} onClick={reload}>Actualizar lista</button> :
          <button className={styles.primary} disabled={busy}>{busy ? "Guardando…" : toggle ? action : teacher ? "Guardar cambios" : "Registrar profesor"}</button>}
      </footer>
    </form>
  </dialog>;
}
