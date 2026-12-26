import { useState } from "react";
import { History, Search, UserRound, Sparkles } from "lucide-react";
import type { AuditChange, AuditEntry, Book } from "./model";
import { Dialog } from "./Settings";
import s from "./evaluation.module.css";

const authors = { admin: "Álvaro", assistant: "Luzmin" };
const clock = new Intl.DateTimeFormat("es-BO", {
  timeZone:"America/La_Paz", dateStyle:"short", timeStyle:"medium"
});

export function appendEvents(book: Book, events: AuditChange[], author: AuditEntry["author"], scope: string): Book {
  const time = new Date().toISOString();
  const previous = book.audit ?? [];
  const merge = events.length === 1 && events[0].edit && events[0].edit === previous[0]?.edit;
  const entries = events.map(event => ({
    ...event, id:crypto.randomUUID(), time, author, scope,
    before: merge ? previous[0].before : event.before
  }));
  return { ...book, audit:[...entries,...(merge ? previous.slice(1) : previous)] };
}

function tone(status: string) {
  if (["Rechazado","Error de lectura","Discrepancia","Observada"].includes(status)) return "error";
  if (["Verificada","Aprobado","Publicado","Importada"].includes(status)) return "ok";
  return status === "Borrador" || status === "Ajuste protegido" ? "draft" : "off";
}

const sample = { activity:"TP01 · Práctico de ejemplo", scope:"Clase ficticia", student:"Alba Ríos",
  original:"80", before:"80", after:"75", reason:"Corrección de la rúbrica" };
const examples: AuditEntry[] = [
  { ...sample, id:"DEMO-03", time:"2026-04-25T00:06:00Z", author:"admin", action:"Sincronización", status:"Verificada", visible:"75" },
  { ...sample, id:"DEMO-02", time:"2026-04-25T00:02:00Z", author:"admin", action:"Revisión de nota", status:"Aprobado", visible:"80" },
  { ...sample, id:"DEMO-01", time:"2026-04-24T18:20:00Z", author:"assistant", action:"Edición de nota", status:"Borrador", visible:"80" },
];

export function Audit({ entries: session }: { entries: AuditEntry[] }) {
  const [example,setExample] = useState(false);
  const entries = example ? examples : session;
  const [query,setQuery] = useState("");
  const [author,setAuthor] = useState("");
  const [action,setAction] = useState("");
  const [status,setStatus] = useState("");
  const [detail,setDetail] = useState<AuditEntry | null>(null);
  const [limit,setLimit] = useState(25);
  const visible = entries.filter(e => (!author || e.author === author) && (!action || e.action === action) &&
    (!status || e.status === status) && [e.student,e.activity,e.reason,e.id].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <div className={s.card}><div className={s.row}>
      <span className={s.symbol} data-kind="tp"><History/></span>
      <div className={s.grow}><h2>{example ? "Ejemplo ficticio" : "Registro de la sesión"} · {entries.length}</h2>
        <p>{example ? "Caso independiente de tu clase. Los eventos de ejemplo no se guardan en la sesión." : "Acciones de esta clase y trimestre, de la más reciente a la más antigua."} Hora de Bolivia.</p></div>
      <button aria-pressed={example} onClick={() => {
        setExample(!example); setQuery(""); setAuthor(""); setAction(""); setStatus(""); setLimit(25);
      }}>{example ? "Volver a la sesión" : "Ver ejemplo"}</button>
    </div></div>
    <div className={s.bar}>
      <label className={s.search}><Search size={16}/><input type="search" aria-label="Buscar evento" placeholder="Estudiante, actividad o motivo"
        value={query} onChange={e => setQuery(e.target.value)}/></label>
      <div className={s.actions}>
        <select aria-label="Autor" value={author} onChange={e => setAuthor(e.target.value)}>
          <option value="">Todos los autores</option><option value="admin">Álvaro</option><option value="assistant">Luzmin</option>
        </select>
        <select aria-label="Acción" value={action} onChange={e => setAction(e.target.value)}>
          <option value="">Todas las acciones</option>{Array.from(new Set(entries.map(e => e.action))).map(a => <option key={a}>{a}</option>)}
        </select>
        <select aria-label="Resultado" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">Todos los resultados</option>{Array.from(new Set(entries.map(e => e.status))).map(a => <option key={a}>{a}</option>)}
        </select>
      </div>
    </div>
    <div className={s.bar}><h2>Eventos · {visible.length}</h2>
      <button onClick={() => {setQuery(""); setAction(""); setAuthor(""); setStatus(""); setLimit(25);}}>Limpiar filtros</button>
    </div>
    {!visible.length ? <div className={s.empty}>
      <h3>{entries.length ? "Sin coincidencias" : "Aún no hay acciones en esta clase"}</h3>
      <p>{entries.length ? "Prueba con otro filtro." : "Al editar una nota o revisar una propuesta, el cambio aparecerá aquí. Recargar la página reinicia el registro."}</p>
    </div> : <div className={s.card}>
      {visible.slice(0,limit).map(entry => <div key={entry.id} className={s.row}>
        <span className={s.symbol} data-kind={entry.author === "admin" ? "tp" : "ex"}>{entry.author === "admin" ? <UserRound/> : <Sparkles/>}</span>
        <div className={s.grow}><h3>{entry.action} · {entry.activity}</h3>
          {entry.student && <p>{entry.student}</p>}
          <p>{authors[entry.author]} · {clock.format(new Date(entry.time))}</p></div>
        {entry.before !== undefined && <strong>{entry.before || "—"} → {entry.after || "—"}</strong>}
        <span className={s.badge} data-state={tone(entry.status)}>{entry.status}</span>
        <button onClick={() => setDetail(entry)}>Ver detalle</button>
      </div>)}
    </div>}
    {visible.length > limit && <button onClick={() => setLimit(limit+25)}>Mostrar más</button>}
    {detail && <Dialog title={detail.action} close={() => setDetail(null)}>
      <h3>{detail.activity}</h3>
      <p>{detail.scope}</p><p>{authors[detail.author]} · {clock.format(new Date(detail.time))} · Bolivia</p>
      <div className={s.preview}>
        <p>Resultado <b>{detail.status}</b></p>
        {detail.student && <p>Estudiante <b>{detail.student}</b></p>}
        {detail.original !== undefined && <p>Original de Classroom <b>{detail.original || "—"}</b></p>}
        {detail.before !== undefined && <p>Valor anterior <b>{detail.before || "—"}</b></p>}
        {detail.after !== undefined && <p>{detail.action === "Importación de Classroom" ? "Nuevo original" : "Propuesta"} <b>{detail.after || "—"}</b></p>}
        {detail.visible !== undefined && <p>Visible al finalizar <b>{detail.visible || "Sin nota"}</b></p>}
      </div>
      <p>{detail.reason || "Sin motivo registrado."}</p>
      <p>Identificador · {detail.id}</p>
      <footer><button onClick={() => setDetail(null)}>Cerrar</button></footer>
    </Dialog>}
  </>;
}
