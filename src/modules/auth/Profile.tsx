import {DailyReview} from "../evaluation/DailyReview";
import Link from "next/link";
import { useState } from "react";
import { Bell, Clock3, FileSpreadsheet, LogOut, Palette, ShieldCheck, Sparkles } from "lucide-react";
import { ThemePicker } from "@/shared/ui/ThemePicker";
import { Dialog } from "../evaluation/Settings";
import s from "../evaluation/evaluation.module.css";
import { grants, readAccess } from "./access";
import type { WebAccount } from "./account";
import { defaultPush, defaultSeparator, savePreference, useDisplayName } from "./preferences";
import { signOut, useSession } from "./session";
import { useAssignedClass } from "./Users";

export function Profile({ account }: { account: WebAccount }) {
  const name = useDisplayName(account);
  const [draft,setDraft] = useState(name);
  const [message,setMessage] = useState("");
  const [exit,setExit] = useState(false);
  const admin = account.role === "admin";
  const scope = useAssignedClass();
  const alias = draft.trim().replace(/\s+/g," ");
  return <section className={s.page}>
    <div className={s.header}><h1>Mi perfil</h1>
      {admin && <Link href="/configuracion">Configuración general</Link>}
    </div>
    <div className={s.card}>
      <div className={s.row}>
        <span className={s.symbol} data-kind={admin ? "tp" : "ex"}>{admin ? <ShieldCheck/> : <Sparkles/>}</span>
        <div className={s.grow}><h2>{name}</h2><p>{admin ? "Administrador" : "Asistente"}</p></div>
        <span className={s.badge} data-state="ok">Sesión activa</span>
      </div>
      <div className={s.row}><div className={s.grow}><h3>{admin ? "Todas las instituciones" :
        account.access?.assigned && scope ? scope : "Sin clase habilitada"}</h3><p>{account.scope}</p></div>
        {admin ? <Link href="/usuarios">Usuarios y permisos</Link> :
          account.access?.assigned && <Link href="/luzmin">Ver mis permisos</Link>}
      </div>
    </div>
    <h2>Nombre en pantalla</h2>
    <form className={s.card} onSubmit={e => {
      e.preventDefault();
      if (!alias || alias === name) return;
      savePreference("name." + account.role,alias);
      setDraft(alias);
      setMessage("Nombre actualizado en esta pestaña.");
    }}>
      <div className={s.row}>
        <label className={s.search}><input aria-label="Nombre en pantalla" maxLength={24} required value={draft}
          onChange={e => {setDraft(e.target.value); setMessage("");}}/></label>
        <div className={s.actions}>
          <button type="button" onClick={() => {setDraft(account.name); setMessage("");}}>Usar nombre original</button>
          <button className={s.primary} disabled={!alias || alias === name}>Guardar nombre</button>
        </div>
        <p>El nombre se usa en el saludo y el menú de tu cuenta. Tu usuario y la identidad registrada en auditoría se conservan.</p>
      </div>
    </form>
    {message && <p role="status">{message}</p>}
    <div className={s.card}>
      <div className={s.row}>
        <Palette size={20}/><div className={s.grow}><h3>Apariencia</h3><p>El tema se aplica al navegador y se comparte entre cuentas.</p></div>
        <ThemePicker/>
      </div>
      <div className={s.row}><div className={s.grow}><h3>Sesión actual</h3><p>Al salir se descartan los cambios académicos de prueba.</p></div>
        <button onClick={() => setExit(true)}><LogOut size={16}/>Cerrar sesión</button>
      </div>
    </div>
    {exit && <Dialog title="Cerrar sesión" close={() => setExit(false)}>
      <p>Se descartarán las notas, decisiones y eventos de esta sesión. Las preferencias de la pestaña se conservarán.</p>
      <footer><button onClick={() => setExit(false)}>Cancelar</button><button className={s.primary} onClick={() => signOut()}>Cerrar sesión</button></footer>
    </Dialog>}
  </section>;
}

export function GeneralSettings() {
  const [push,setPush] = useState(defaultPush);
  const [separator,setSeparator] = useState(defaultSeparator);
  const [message,setMessage] = useState("");
  return <section className={s.page}>
    <div className={s.header}><h1>Configuración general</h1><Link href="/perfil">Mi perfil</Link></div>
    <p className={s.note}>Preferencias de demostración para esta pestaña. Puedes cambiar cada opción al preparar un aviso o una descarga.</p>
    <div className={s.card}>
      <label className={s.row}><Bell size={20}/><div className={s.grow}><h3>Incluir notificación push</h3>
        <p>Activa esta opción al abrir un nuevo aviso o comunicado. El envío siempre requiere confirmación.</p></div>
        <input type="checkbox" checked={push} onChange={e => {setPush(e.target.checked); setMessage("");}}/></label>
      <label className={s.row}><FileSpreadsheet size={20}/><div className={s.grow}><h3>Separador de archivos CSV</h3>
        <p>Se utiliza en Reportes y Exportaciones.</p></div>
        <select value={separator} onChange={e => {setSeparator(e.target.value); setMessage("");}}>
          <option value=";">Punto y coma</option><option value=",">Coma</option>
        </select></label>
    </div>
    <div className={s.bar}>
      <button onClick={() => {setPush(true); setSeparator(";"); setMessage("Guarda para aplicar los valores originales.");}}>Restablecer valores</button>
      <button className={s.primary} onClick={() => {
        savePreference("push",push ? "on" : "off");
        savePreference("separator",separator);
        setMessage("Preferencias guardadas para los próximos avisos y reportes.");
      }}>Guardar preferencias</button>
    </div>
    {message && <p role="status">{message}</p>}
    <h2>Administración académica</h2>
    <div className={s.card}>
      <div className={s.row}><div className={s.grow}><h3>Gestión y trimestre vigente</h3><p>Elige el periodo de inicio de los estudiantes.</p></div><Link href="/gestiones">Gestionar periodos</Link></div>
      <div className={s.row}><div className={s.grow}><h3>Categorías y ponderaciones</h3><p>Configura los máximos por clase y trimestre.</p></div><Link href="/categorias">Ver categorías</Link></div>
      <div className={s.row}><div className={s.grow}><h3>Cuentas web</h3><p>Consulta la clase y los permisos de Luzmin.</p></div><Link href="/usuarios">Administrar permisos</Link></div>
    </div>
    <h2>Conexiones y automatización</h2>
    <div className={s.card}>
      <div className={s.row}><Clock3 size={20}/><div className={s.grow}><h3>Revisión de las 20:00 · Bolivia</h3><p>America/La_Paz · Consulta el estado y los pendientes en Luzmin.</p></div><Link href="/luzmin">Ver Luzmin</Link></div>
      <div className={s.row}><div className={s.grow}><h3>Google Classroom y Google Sheets</h3>
        <p>Importación de solo lectura y verificación de notas aprobadas. El Excel institucional se procesa manualmente.</p></div>
        <Link href="/importaciones">Ver conexión</Link></div>
    </div>
  </section>;
}

export function AssistantScope({admin}: {admin:boolean}) {
  const access = useSession()?.access ?? readAccess();
  const scope = useAssignedClass();
  const active = !!scope && access.enabled && access.assigned;
  return <section className={s.page}>
    <div className={s.header}><h1>Luzmin</h1>{admin && <Link href="/usuarios">Editar permisos</Link>}</div>
    <div className={s.card}><div className={s.row}>
      <span className={s.symbol} data-kind="ex"><Sparkles/></span>
      <div className={s.grow}><h2>Asistente académica</h2><p>{active ? scope : "Sin acceso académico activo"}</p></div>
      <span className={s.badge} data-state={active ? "ok" : "off"}>{active ? "Acceso de prueba" : "En pausa"}</span>
    </div></div>
    <h2>Permisos de la clase</h2>
    <div className={s.card}>{(["compare","edit","reports","audit"] as const).map(key =>
      <div key={key} className={s.row}><div className={s.grow}>{grants[key]}</div>
        <span className={s.badge} data-state={active && access[key] ? "ok" : "off"}>{active && access[key] ? "Permitido" : "Desactivado"}</span>
      </div>)}</div>
    {admin ? <DailyReview manual/> : <div className={s.card}><div className={s.row}><Clock3 size={20}/><div className={s.grow}><h3>Resumen de las 20:00 · Bolivia</h3>
      <p>El docente revisa las propuestas y decide si las aprueba, rechaza o deja pendientes. Los avisos requieren su autorización.</p></div>
      {active && <Link href="/borradores">Revisar cambios</Link>}</div></div>}
  </section>;
}
