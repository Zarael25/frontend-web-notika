import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChevronLeft, ChevronRight, Eye, Pencil, Search, UserPlus, Users, X } from "lucide-react";
import type { WebRole } from "../auth/account";
import type { Course } from "../courses/catalog";
import { readRegistry, saveRegistry, type Institution } from "../institutions/registry";
import { useAcademicFilters } from "../navigation/AcademicSelector";
import { terms } from "../periods/calendar";
import { demoCode, identityKey, profiles, roster, withProfile, type Student } from "./directory";
import styles from "./students.module.css";

type Props = { role: WebRole; register: boolean; enrolled: boolean };
type Editor = { previous: Institution; student?: Student; editing: boolean; course?: Course };
const pageSize = 8;
const mask = (number: string) => "•••• " + number.slice(-2);
const group = (row: Course) => row.grade + ".º " + row.group + " · " + row.level + " · " + row.shift;
const normalize = (text: string) => text.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

export function Students(props: Props) {
  const { institution, year, term } = useAcademicFilters();
  if (!institution) return <div className={styles.empty}>
    <h1>Estudiantes</h1><p>Sin institución activa.</p>
    {props.role === "admin" && <Link href="/instituciones">Gestionar instituciones</Link>}
  </div>;
  return <Directory {...props} item={institution} key={institution.id + year + term + props.role} />;
}

function Directory({ item, role, register, enrolled }: Props & { item: Institution }) {
  const { rows, year, term } = useAcademicFilters();
  const admin = role === "admin";
  const [editor, setEditor] = useState<Editor | null>(() => register && admin ? { previous: item, editing: true } : null);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState(enrolled || !admin ? "enrolled" : "all");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState("");
  const enrolledRows = roster(item, year.slice(-4), terms.indexOf(term as typeof terms[number]), rows);
  const people = profiles(item).filter(person => admin || enrolledRows.has(person.id));
  const results = people.filter(person => {
    const course = enrolledRows.get(person.id);
    if (scope === "enrolled" ? !course : scope === "unassigned" ? course : scope !== "all" && course?.id !== scope) return false;
    if (status && person.active !== (status === "active")) return false;
    const ci = identityKey(query);
    return normalize(demoCode(person.id) + " " + person.name + " " + person.email).includes(normalize(query)) ||
      (admin && ci.length > 0 && identityKey(person.identityNumber).includes(ci));
  });
  const current = Math.min(page, Math.max(0, Math.ceil(results.length / pageSize) - 1));
  const start = current * pageSize;
  function reset() {
    setQuery(""); setStatus(""); setScope(admin ? "all" : "enrolled"); setPage(0);
  }
  function open(student?: Student) {
    setNotice("");
    setEditor({ previous: item, student, editing: !student, course: student && enrolledRows.get(student.id) });
  }

  return (
    <section className={styles.page}>
      <div className={styles.header}>
        <div><h1>Estudiantes</h1><p>{item.name} · {year} · {term}</p></div>
        {admin && <button className={styles.primary} onClick={() => open()}><UserPlus size={18} />Registrar estudiante</button>}
      </div>
      {notice && <p role="status">{notice}</p>}
      <div className={styles.card}>
        <div className={styles.tools}>
          <label><Search size={17} /><input type="search" value={query} aria-label="Buscar estudiante"
            placeholder={admin ? "Código, nombre, carnet o correo" : "Nombre o correo"}
            onChange={e => { setQuery(e.target.value); setPage(0); }} /></label>
          <select aria-label="Matrícula o curso" value={scope} onChange={e => { setScope(e.target.value); setPage(0); }}>
            {admin && <option value="all">Toda la institución</option>}
            <option value="enrolled">Matriculados</option>
            {admin && <option value="unassigned">Sin matrícula en el periodo</option>}
            {rows.map(row => <option key={row.id} value={row.id}>{group(row)}</option>)}
          </select>
          <select aria-label="Estado de ficha" value={status} onChange={e => { setStatus(e.target.value); setPage(0); }}>
            <option value="">Todos los estados</option><option value="active">Activos</option><option value="inactive">Inactivos</option>
          </select>
        </div>
        {results.length ? <table aria-label="Estudiantes">
          <thead><tr><th>Estudiante</th><th>Carnet</th><th>Curso en el periodo</th><th>Ficha</th><th>Acciones</th></tr></thead>
          <tbody>{results.slice(start, start + pageSize).map(person => {
            const course = enrolledRows.get(person.id);
            return <tr key={person.id}>
              <th scope="row"><div className={styles.person}>
                <span>{person.name.split(" ").slice(0,2).map(part => part[0]).join("").toUpperCase()}</span>
                <div>{person.name}<small>{demoCode(person.id)} · {person.email || "Sin correo"}</small></div>
              </div></th>
              <td>{mask(person.identityNumber)}</td>
              <td>{course ? <>{course.grade}.º {course.group} · {course.level}<small>{course.shift}</small></> : "Sin matrícula"}</td>
              <td><b data-active={person.active}>{person.active ? "Activa" : "Inactiva"}</b></td>
              <td><button onClick={() => open(person)} aria-label={"Ver ficha de " + person.name}><Eye size={17} />Ver</button></td>
            </tr>;
          })}</tbody>
        </table> : <div className={styles.empty}>
          <Users size={32} /><h2>{people.length ? "Sin coincidencias" : "Sin estudiantes registrados"}</h2>
          {!!people.length && <button onClick={reset}>Limpiar filtros</button>}
        </div>}
        <footer>
          <small aria-live="polite">{results.length ? start + 1 : 0}–{Math.min(start + pageSize, results.length)} de {results.length} estudiantes</small>
          <button aria-label="Página anterior" disabled={!current} onClick={() => setPage(current - 1)}><ChevronLeft size={18} /></button>
          <button aria-label="Página siguiente" disabled={start + pageSize >= results.length} onClick={() => setPage(current + 1)}><ChevronRight size={18} /></button>
        </footer>
      </div>
      <p>Datos de prueba · La matrícula corresponde a la gestión y al trimestre seleccionados.</p>
      {editor && <Profile editor={editor} admin={admin} close={() => setEditor(null)}
        edit={() => setEditor({ ...editor, editing: true })} saved={changed => {
          reset(); setEditor(null);
          setNotice((editor.student ? "Ficha actualizada." : "Estudiante registrado sin matrícula.") + (changed ? " Contraseña validada solo como prueba. No se guardó." : ""));
        }} />}
    </section>
  );
}

function Profile({ editor, admin, close, edit, saved }: {
  editor: Editor; admin: boolean; close: () => void; edit: () => void; saved: (changed: boolean) => void;
}) {
  const { student, previous, course, editing } = editor;
  const modal = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [changing, setChanging] = useState(!student);
  const [visible, setVisible] = useState(false);
  useEffect(() => { modal.current?.showModal(); }, []);
  useEffect(() => {
    if (editing && window.location.search.includes("accion=registrar")) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [editing]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!admin || !editing) return;
    const data = new FormData(event.currentTarget);
    const field = (key: string) => String(data.get(key) ?? "").trim();
    const password = changing ? String(data.get("password") ?? "") : undefined;
    if (password !== undefined && password.trim().length < 8) return setError("Usa al menos 8 caracteres para la contraseña de prueba.");
    if (changing && password !== data.get("confirmPassword")) return setError("Las contraseñas no coinciden.");
    try {
      const all = readRegistry();
      if (!all) throw new Error("No se pudo leer el registro de estudiantes.");
      const profile = {
        id: student?.id ?? "local-" + crypto.randomUUID(), name: field("name").replace(/\s+/g, " "),
        identityNumber: field("identityNumber").toUpperCase(), email: field("email"), active: field("status") === "active",
      };
      const item = withProfile(previous, all, profile);
      saveRegistry({ kind: "update", previous, item });
      modal.current?.close();
      saved(changing);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar la ficha.");
    }
  }

  return <dialog ref={modal} aria-labelledby="profile-title" onClose={close}>
    <div className={styles.header}>
      <h2 id="profile-title">{editing ? student ? "Editar estudiante" : "Registrar estudiante" : "Ficha del estudiante"}</h2>
      <button aria-label="Cerrar" onClick={() => modal.current?.close()}><X size={20} /></button>
    </div>
    <p>{previous.name}</p>
    {admin && editing ? <form onSubmit={submit} onChange={() => setError("")} autoComplete="off">
      <p className={styles.warning}>Usa datos ficticios. La contraseña solo se valida en pantalla. No se guarda ni habilita el acceso móvil.</p>
      <fieldset className={styles.inputs}>
      <p>Código permanente · {student ? demoCode(student.id) : "Asignación automática al registrar"} (demo)</p>
      <label>Nombre completo<input name="name" required maxLength={120} defaultValue={student?.name} /></label>
      <label>Carnet de identidad<input name="identityNumber" required maxLength={32} defaultValue={student?.identityNumber} placeholder="Ej. DEMO-001-A" /></label>
      <label>Correo institucional (opcional)<input name="email" type="email" maxLength={160} defaultValue={student?.email} /></label>
      <label>Estado de la ficha<select name="status" defaultValue={student?.active === false ? "inactive" : "active"}>
        <option value="active">Activa</option><option value="inactive">Inactiva</option>
      </select></label>
      <div className={styles.access}>
        <div className={styles.header}>
          <strong>Acceso móvil</strong>
          {student && <button type="button" aria-expanded={changing} onClick={() => {
            setChanging(!changing); setVisible(false); setError("");
          }}>{changing ? "Conservar contraseña" : "Cambiar contraseña"}</button>}
        </div>
        {changing && <>
          <label>{student ? "Nueva contraseña" : "Contraseña inicial"}
            <input type={visible ? "text" : "password"} name="password" autoComplete="new-password" required maxLength={256} placeholder="Mínimo 8 caracteres" />
          </label>
          <label>Confirmar contraseña
            <input type={visible ? "text" : "password"} name="confirmPassword" autoComplete="new-password" required maxLength={256} />
          </label>
          <button type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? "Ocultar" : "Mostrar"} contraseñas</button>
        </>}
      </div>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <footer><button type="button" onClick={() => modal.current?.close()}>Cancelar</button>
        <button className={styles.primary}>Guardar ficha</button></footer>
    </form> : student && <>
      <h3>{student.name}</h3>
      <dl>
        <dt>Código permanente</dt><dd>{demoCode(student.id)} · Demo</dd>
        <dt>ID de Classroom</dt><dd>{student.id.startsWith("local-") ? "Sin vincular" : "DEMO-GC-" + demoCode(student.id).slice(4)}</dd>
        <dt>Carnet de identidad</dt><dd>{mask(student.identityNumber)}</dd>
        <dt>Correo institucional</dt><dd>{student.email || "Sin correo"}</dd>
        <dt>Ficha</dt><dd>{student.active ? "Activa" : "Inactiva"}</dd>
        <dt>Curso en el periodo</dt><dd>{course ? group(course) : "Sin matrícula"}</dd>
      </dl>
      {admin && <footer><button onClick={() => { setChanging(true); edit(); }}>Cambiar contraseña</button>
        <button className={styles.primary} onClick={edit}><Pencil size={16} />Editar estudiante</button></footer>}
    </>}
  </dialog>;
}
