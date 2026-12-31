import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { GraduationCap } from "lucide-react";
import s from "./evaluation.module.css";

const messages: Record<string,string> = {
  offline: "Conecta la cuenta institucional de Luzmin para consultar Classroom.",
  cancelled: "Cancelaste la autorización. Puedes volver a intentarlo.",
  invalid: "El enlace venció o la sesión cambió. Inicia la conexión de nuevo.",
  denied: "El correo de Google no coincide con la cuenta configurada de Luzmin.",
  unverified: "Google no confirmó el correo de la cuenta docente.",
  missingSheets: "Falta autorizar Google Sheets. Vuelve a consultar el estado para reintentar.",
  missingCourses: "Falta el permiso para consultar cursos.",
  missingRoster: "Falta el permiso para consultar listas de estudiantes.",
  missingWork: "Falta el permiso para consultar trabajos y calificaciones.",
  missingTopics: "Falta el permiso para consultar temas.",
  error: "No se pudo verificar la conexión. Comprueba tu sesión y vuelve a consultar el estado.",
  revokeError: "No se pudo confirmar la desconexión. Vuelve a consultar el estado antes de intentarlo otra vez.",
};

export function GoogleConnection() {
  const [sheets,setSheets]=useState(false);
  const [sheetUrl,setSheetUrl]=useState("");
  const [tab,setTab]=useState("3A-D");
  const [message,notify]=useState("");
  const [courses, setCourses] = useState<{id:string; name:string; section?:string; courseState:string}[]>();
  const [courseError, setCourseError] = useState("");
  const started = useRef(false);
  const [status, setStatus] = useState("offline");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(true);
  const [confirm, setConfirm] = useState(false);

  async function request(action: string, ticket?: unknown) {
    notify("");
    setBusy(true);
    setCourses(undefined);
    setCourseError("");
    setConfirm(false);
    try {
      const response = await fetch("/api/classroom", {
        method: "POST", cache: "no-store", headers: { "Content-Type": "application/json", "X-Notika-Client": "web" },
        body: JSON.stringify({ action, ticket }),
      });
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (result.url && new URL(result.url).origin === "https://accounts.google.com") {
        window.location.assign(result.url);
        return;
      }
      if(action==="checkSheet"){
        const responses:Record<string,string>={
          read:result.template?"Lectura correcta. Se reconocieron SIGLA, Nombre, Saber y Hacer.":"Lectura correcta. Revisa la estructura de los encabezados.",
          forbidden:"La cuenta no tiene acceso al archivo. Revisa los permisos.",
          disabled:"Habilita Google Sheets API en el proyecto de Google Cloud.",
          notFound:"Archivo no encontrado o sin acceso. Verifica el enlace y los permisos.",
          badTab:"Verifica el nombre de la pestaña y que el archivo sea de Google Sheets.",
          invalid:"Revisa el enlace y la pestaña.",
          expired:"La conexión venció. Vuelve a autorizar Google Sheets.",
          missingSheets:messages.missingSheets
        };
        notify(responses[result.status]??messages.error);
      } else if (action === "courses" && result.status === "ready") setCourses(result.courses);
      else if (action === "courses" && result.status === "denied")
        setCourseError("Google no permite consultar los cursos. Revisa el acceso docente.");
      else {
        setSheets(result.sheets===true);
        setStatus(result.status);
        setEmail(result.email || "");
      }
    } catch {
      if(action==="checkSheet")notify(messages.error);
      else if (action === "courses") setCourseError("No se pudo completar la consulta. Vuelve a intentarlo.");
      else setStatus(action === "disconnect" ? "revokeError" : "error");
    }
    setBusy(false);
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const ticket = new URLSearchParams(window.location.hash.slice(1)).get("google");
    if (ticket) window.history.replaceState(window.history.state, "", window.location.pathname);
    void request(ticket ? "finish" : "status", ticket || undefined);
  }, []);

  const connected = status === "connected";
  const retry = status === "missingSheets" || status === "error" || status === "revokeError";
  return <section className={s.page} aria-label="Cuenta docente">
    <div className={s.card}><div className={s.row} style={{flexWrap:"wrap"}}>
      <span className={s.symbol} data-kind="tp"><GraduationCap /></span>
      <div className={s.grow}>
        <h3>Cuenta docente · Google Classroom</h3>
        <p role="status">{busy ? "Consultando Google Classroom…" : connected ? "Conectada · " + email : messages[status]}</p>
        <p>Actualización manual. Revisa la vista previa y confirma para guardar en Notika. Classroom se consulta en modo de solo lectura.</p>
        {!connected && !retry && !busy && <p>Al ir a Google se perderá la selección que no hayas guardado.</p>}
      </div>
      {connected && !confirm && <button className={s.primary} disabled={busy} onClick={()=>void request("courses")}>
        {courses ? "Actualizar cursos" : "Ver cursos"}
      </button>}
      {confirm ? <div className={s.actions}>
        <p>Se revocará el acceso de Notika a Google para todo el panel. Google también puede revocar accesos del mismo proyecto, incluido Postman.</p>
        <button onClick={() => setConfirm(false)}>Cancelar</button>
        <button onClick={() => void request("disconnect")}>Confirmar desconexión</button>
      </div> : <button className={s.primary} disabled={busy}
        onClick={() => connected ? setConfirm(true) : void request(retry ? "status" : "start")}>
        {connected ? "Desconectar" : retry ? "Consultar estado" : "Conectar con Google"}
      </button>}
    </div>
      {connected && <section className={s.row} style={{flexWrap:"wrap"}}>
        <div className={s.grow}><h3>Google Sheets · {sheets?"Autorizado":"Sin autorización"}</h3>
          <p>El permiso de Google permite ver, crear, editar y borrar todas las hojas de la cuenta. La comprobación solo lee los encabezados A3:V5.</p></div>
        <button disabled={busy} onClick={()=>void request("startSheets")}>{sheets?"Volver a autorizar Sheets":"Conectar Google Sheets"}</button>
        {sheets && <div className={s.actions} style={{width:"100%",flexWrap:"wrap"}}>
          <input aria-label="Enlace de Google Sheets" placeholder="Enlace de Google Sheets" style={{flex:"1 1 240px"}} value={sheetUrl} disabled={busy} onChange={e=>{setSheetUrl(e.target.value);notify("");}}/>
          <input aria-label="Pestaña" placeholder="Pestaña" style={{width:115}} value={tab} disabled={busy} onChange={e=>{setTab(e.target.value);notify("");}}/>
          <button className={s.primary} disabled={busy || !sheetUrl.trim() || !tab.trim()} onClick={()=>void request("checkSheet",{url:sheetUrl,tab})}>Comprobar lectura</button>
        </div>}
        {message && <p role="status">{message}</p>}
      </section>}
      {courseError && <p role="alert">{courseError}</p>}
      {courses && <div style={{marginTop:16}}>
        <h3>Cursos de la cuenta docente · {courses.length}</h3>
        {courses.map(course=><p key={course.id}>{[course.name,course.section,
          ({ACTIVE:"Activo",ARCHIVED:"Archivado",PROVISIONED:"Por activar",DECLINED:"Rechazado",SUSPENDED:"Suspendido"} as Record<string,string>)[course.courseState] ?? "No disponible"].filter(Boolean).join(" · ")}</p>)}
        <p>Para vincular un curso activo, abre <Link href="/materias"><u>Materias</u></Link> y elige tu clase.</p>
      </div>}
    </div>
  </section>;
}
