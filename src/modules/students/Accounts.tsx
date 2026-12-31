import { useEffect, useRef, useState, type FormEvent } from "react";
import { RefreshCw, Search, UserPlus, X } from "lucide-react";
import { listAccounts, updateAccount, type Account } from "./account-api";
import { ExcelImport } from "./ExcelImport";
import { StudentProfile } from "./StudentProfile";
import styles from "./students.module.css";

type Props = { school: string; name: string; register: boolean };
type Action = { row: Account; password: boolean };

export function Accounts({ school, name, register }: Props) {
  const [rows, setRows] = useState<Account[]>([]);
  const [profile, setProfile] = useState<string | null>(register ? "" : null);
  const [classroom, setClassroom] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState("");
  const [version, reload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [action, setAction] = useState<Action>();
  useEffect(() => {
    let current = true;
    listAccounts(school).then(data => { if (current) setRows(data); })
      .catch(e => { if (current) setError(e.message); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [school, version]);
  const normalize = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  const results = rows.filter(row => (!status || String(row.active) === status) &&
    (!classroom || String(row.classroomLinked) === classroom) &&
    normalize(row.displayName + " " + row.studentCode).includes(normalize(query)));
  const size = 10;
  const current = Math.min(page, Math.max(0, Math.ceil(results.length / size) - 1));
  const start = current * size;
  function refresh() {
    setError(""); setLoading(true); reload(v => v + 1);
  }
  return <section className={styles.page}>
    <div className={styles.header}>
      <div><h1>Estudiantes</h1><p>{name} · Directorio institucional</p></div>
      <div className={styles.header}>
        <button disabled={loading} onClick={() => { setNotice(""); refresh(); }}><RefreshCw size={16} />Actualizar</button>
        <ExcelImport refresh={refresh} />
        <button className={styles.primary} disabled={loading || !!error} onClick={() => { setNotice(""); setProfile(""); }}>
          <UserPlus size={18} />Registrar estudiante</button>
      </div>
    </div>
    {notice && <p role="status">{notice}</p>}
    <div className={styles.card}>
      <div className={styles.tools}>
        <label><Search size={17} /><input type="search" placeholder="Buscar por nombre o código"
          aria-label="Buscar estudiante" value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} /></label>
        <select aria-label="Vínculo con Classroom" value={classroom} onChange={e => { setClassroom(e.target.value); setPage(0); }}>
          <option value="">Classroom · Todos</option><option value="true">Vinculados</option><option value="false">Sin vincular</option>
        </select>
        <select aria-label="Estado de cuenta" value={status} onChange={e => { setStatus(e.target.value); setPage(0); }}>
          <option value="">Todas las cuentas</option><option value="true">Activas</option><option value="false">Inactivas</option>
        </select>
      </div>
      {loading ? <p className={styles.empty}>Cargando cuentas…</p> :
        error ? <p className={styles.empty} role="alert">{error}</p> :
        results.length === 0 ? <p className={styles.empty}>{rows.length ? "Sin coincidencias" : "Sin cuentas registradas"}</p> :
        <><div className={styles.columns} aria-hidden="true"><span>Estudiante</span><span>Classroom</span><span>Cuenta</span><span>Acciones</span></div>
        <ul className={styles.accounts}>{results.slice(start, start + size).map(row => <li key={row.id}>
          <div><strong>{row.displayName}</strong><small>{row.studentCode}{row.hasSingleSurname && " · Apellido único"}</small></div>
          <span data-linked={row.classroomLinked}><b>Classroom · </b>{row.classroomLinked ? "Vinculado" : "Sin vincular"}</span>
          <span data-active={row.active}>{row.active ? "Activa" : "Inactiva"}</span>
          <div className={styles.header}>
            <button aria-label={"Ver ficha de " + row.displayName} onClick={() => setProfile(row.id)}>Ver ficha</button>
            {row.active && <button onClick={() => setAction({ row, password: true })}>Cambiar contraseña</button>}
            <button onClick={() => setAction({ row, password: false })}>{row.active ? "Desactivar" : "Reactivar"}</button>
          </div>
        </li>)}</ul></>}
      {!loading && !error && results.length > 0 && <footer>
        <small>{start + 1}–{Math.min(start + size, results.length)} de {results.length}</small>
        <button disabled={!current} onClick={() => setPage(current - 1)}>Anterior</button>
        <button disabled={start + size >= results.length} onClick={() => setPage(current + 1)}>Siguiente</button>
      </footer>}
    </div>
    {profile !== null && !loading && !error && <StudentProfile key={profile} school={school} schoolName={name}
      rows={rows} student={profile || undefined} open={setProfile} close={() => setProfile(null)}
      unlinked={updated => {
        setRows(data => data.map(row => row.id === updated.id ? updated : row));
        setNotice(updated.displayName + " · Vínculo de Classroom eliminado.");
        setProfile(null);
      }}
      saved={saved => {
        setNotice(saved.displayName + " · " + saved.studentCode + (profile ? " · Ficha actualizada." : " · Registro completado."));
        setProfile(null); setQuery(""); setStatus(""); setClassroom(""); setPage(0); refresh();
      }} />}
    {action && <Confirm {...action} school={school} close={() => setAction(undefined)} saved={updated => {
      setRows(data => data.map(row => row.id === updated.id ? updated : row));
      setNotice(updated.displayName + " · " + (action.password ? "Contraseña actualizada." :
        updated.active ? "Cuenta reactivada." : "Cuenta desactivada."));
      setAction(undefined);
    }} />}
  </section>;
}

function Confirm({ row, school, password, close, saved }: Action & {
  school: string; close: () => void; saved: (row: Account) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { dialog.current?.showModal(); }, []);
  const title = password ? "Cambiar contraseña" : row.active ? "Desactivar cuenta" : "Reactivar cuenta";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const value = password ? String(data.get("password")) : undefined;
    if (password && (!value?.trim() || value !== data.get("confirmation")))
      return setError("Escribe la misma contraseña en ambos campos.");
    setBusy(true); setError("");
    try { saved(await updateAccount(school, row, value)); }
    catch (e) { setError(e instanceof Error ? e.message : "No se pudo guardar."); setBusy(false); }
  }
  return <dialog ref={dialog} aria-labelledby="account-title" onCancel={e => busy ? e.preventDefault() : close()}>
    <form onSubmit={submit}>
      <div className={styles.header}><h2 id="account-title">{title}</h2>
        <button type="button" aria-label="Cerrar" disabled={busy} onClick={close}><X size={18} /></button></div>
      <p>{row.displayName} · {row.studentCode}</p>
      <p className={styles.warning}>{password ? "Usa de 15 a 128 caracteres. Se cerrará la sesión actual." :
        row.active ? "Se cerrará la sesión y se bloqueará el acceso. Se conservarán la matrícula y las notas." :
        "El estudiante podrá volver a ingresar con su última contraseña."}</p>
      {password && <>
        <label>Nueva contraseña<input type="password" name="password" autoComplete="new-password"
          required minLength={15} maxLength={128} disabled={busy} /></label>
        <label>Confirmar contraseña<input type="password" name="confirmation" autoComplete="new-password"
          required minLength={15} maxLength={128} disabled={busy} /></label>
      </>}
      {error && <p role="alert">{error}</p>}
      <footer><button type="button" disabled={busy} onClick={close}>Cancelar</button>
        <button className={styles.primary} disabled={busy}>{busy ? "Guardando…" : title}</button></footer>
    </form>
  </dialog>;
}
