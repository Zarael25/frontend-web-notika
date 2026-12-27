import { useEffect, useState } from "react";
import { ShieldCheck, Sparkles, Smartphone, LockKeyhole, FlaskConical } from "lucide-react";
import { listSchools } from "../institutions/api";
import { listSubjects } from "../subjects/api";
import { useSession } from "./session";
import { Dialog } from "../evaluation/Settings";
import { defaults, grants, readAccess, saveAccess, type Access } from "./access";

import s from "../evaluation/evaluation.module.css";

const keys = Object.keys(grants) as (keyof Access)[];
const reserved = [
  "Administrar cuentas, permisos, matrículas y configuración académica",
  "Aprobar o rechazar propuestas y sincronizar con Google Sheets",
  "Mostrar u ocultar promedios y elegir el trimestre vigente",
  "Enviar avisos y comunicados, importar notas y exportar archivos",
];

export function useAssignedClass() {
  const role = useSession()?.role;
  const [label, setLabel] = useState("");
  useEffect(() => {
    if (role !== "assistant") return;
    let live = true;
    async function load() {
      const schools = await listSchools();
      const labels = await Promise.all(schools.filter(row => row.active).map(async school => {
        const subjects = await listSubjects(school.id);
        return subjects.map(subject => school.name + " · " + subject.name);
      }));
      if (live) setLabel(labels.flat().join(", "));
    }
    load().catch(() => { if (live) setLabel(""); });
    return () => { live = false; };
  }, [role]);
  return role === "assistant" ? label : "";
}

export function Users() {
  const [saved,setSaved] = useState(readAccess);
  const [draft,setDraft] = useState(saved);
  const [confirm,setConfirm] = useState(false);
  const [message,setMessage] = useState("");
  const scope = useAssignedClass();
  const changes = keys.filter(k => saved[k] !== draft[k]);
  const available = draft.enabled && draft.assigned && !!scope;
  const owner = { name: "Álvaro", username: "demo-admin" };
  const assistant = { name: "Luzmin", username: "demo-assistant" };

  function apply() {
    const stored = saveAccess(draft);
    setSaved(draft);
    setConfirm(false);
    setMessage(stored ? "Permisos de prueba guardados. La simulación no cambia el acceso real." :
      "El almacenamiento está bloqueado. La simulación se conserva solo hasta recargar.");
  }

  return <section className={s.page}>
    <div className={s.header}><div><h1>Usuarios y permisos</h1>
      <p>Simulación de permisos · No modifica las cuentas de la API</p></div></div>
    <p className={s.note}><FlaskConical size={17}/>Los cambios se aplican únicamente en esta pestaña. No modifican cuentas institucionales.</p>
    <div className={s.card}>
      <div className={s.row}>
        <span className={s.symbol} data-kind="tp"><ShieldCheck/></span>
        <div className={s.grow}><h3>{owner.name} · Administrador</h3><p>{owner.username} · Todas las clases e instituciones</p></div>
        <span className={s.badge} data-state="ok">Propietario</span>
      </div>
      <div className={s.row}>
        <span className={s.symbol} data-kind="ex"><Sparkles/></span>
        <div className={s.grow}><h3>{assistant.name} · Asistente</h3><p>{assistant.username} · {scope || "Sin clase activa en la gestión de prueba"}</p></div>
        <span className={s.badge} data-state={saved.enabled && saved.assigned && scope ? "ok" : "off"}>
          {!saved.enabled ? "Acceso pausado" : !saved.assigned || !scope ? "Sin clase habilitada" : "Acceso limitado"}</span>
      </div>
      <div className={s.row}>
        <span className={s.symbol} data-kind="mobile"><Smartphone/></span>
        <div className={s.grow}><h3>Estudiantes</h3><p>Acceden desde la aplicación móvil para consultar sus propios datos publicados.</p></div>
        <span className={s.badge} data-state="off">Sin acceso web</span>
      </div>
    </div>
    <div className={s.bar}><h2>Permisos de Luzmin</h2>
      <button onClick={() => {setDraft(defaults); setMessage("");}}>Restablecer valores de prueba</button></div>
    <p>Al pausar el acceso o retirar la clase se conservan las opciones seleccionadas para una futura reactivación.</p>
    <div className={s.card}>{keys.map(k => {
      const locked = k === "assigned" ? !draft.enabled : k !== "enabled" && !available;
      return <label className={s.row} key={k}>
        <input type="checkbox" checked={draft[k]} disabled={locked} onChange={e => {
          setDraft({...draft,[k]:e.target.checked}); setMessage("");
        }}/>
        <div className={s.grow}>{grants[k]}
          {k === "assigned" && <p>{scope || "La institución, el curso y la materia deben estar activos."}</p>}
          {k === "edit" && <p>Si desmarcas esta opción, el libro de la clase queda en modo de consulta.</p>}
        </div>
        <span className={s.badge} data-state={!locked && draft[k] ? "ok" : "off"}>
          {locked ? "En pausa" : draft[k] ? "Permitido" : "Desactivado"}</span>
      </label>;
    })}</div>
    <div className={s.bar}>
      <p>{changes.length ? "Cambios pendientes · " + changes.length : "Sin cambios pendientes"}</p>
      <div className={s.actions}>
        <button disabled={!changes.length} onClick={() => setDraft(saved)}>Descartar</button>
        <button className={s.primary} disabled={!changes.length} onClick={() => setConfirm(true)}>Guardar permisos</button>
      </div>
    </div>
    {message && <p role="status">{message}</p>}
    <h2>Acciones reservadas al docente</h2>
    <div className={s.card}>{reserved.map(text => <div className={s.row} key={text}>
      <LockKeyhole size={16}/><div className={s.grow}>{text}</div>
    </div>)}</div>
    {confirm && <Dialog title="Confirmar permisos de Luzmin" close={() => setConfirm(false)}>
      <p>{!draft.enabled ? "Acceso desactivado en la simulación." : !available ?
        "Luzmin podrá entrar sin consultar datos académicos." : scope}</p>
      {changes.map(k => <p key={k}>{grants[k]} · <b>{draft[k] ? "Activar" : "Desactivar"}</b></p>)}
      <footer><button onClick={() => setConfirm(false)}>Cancelar</button>
        <button className={s.primary} onClick={apply}>Confirmar cambios</button></footer>
    </Dialog>}
  </section>;
}
