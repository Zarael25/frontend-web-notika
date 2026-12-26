import { defaultPush } from "../auth/preferences";
import { useState } from "react";
import { Bell, Megaphone, Search, Send } from "lucide-react";
import { demoCode } from "../students/directory";
import { Dialog } from "./Settings";
import type { Notice, Workspace } from "./model";
import s from "./evaluation.module.css";

type Props = Workspace & { admin: boolean; grades: boolean; subject: string; initial: string };

export function Notices({ book, students, keyId, update, admin, grades, subject, initial }: Props) {
  const [activity,setActivity] = useState("");
  const [ids,setIds] = useState<string[]>(initial ? [initial] : []);
  const [query,setQuery] = useState("");
  const [title,setTitle] = useState("");
  const [body,setBody] = useState("");
  const [push,setPush] = useState(defaultPush);
  const [confirm,setConfirm] = useState(false);
  const [result,setResult] = useState("");
  const history = (book.notices ?? []).filter(n => Boolean(n.activity) === grades);
  const tasks = book.activities.filter(t => t.published);
  const target = tasks.find(t => t.id === activity)?.published;
  const label = target ? target.code + " · " + target.name : "Todas las actividades";
  const heading = grades ? "Calificaciones disponibles" : title.trim();
  const message = grades ? "Consulta " + (target ? "tu nota de " + target.name : "tus calificaciones") + " en " + subject + "." : body.trim();
  const people = noticeRecipients(book,students,grades,activity);
  const matches = people.filter(r => (r.person.name + " " + r.code).toLowerCase().includes(query.trim().toLowerCase()));
  const selected = people.filter(r => ids.includes(r.person.id));
  const ready = admin && !!heading && !!message && selected.length > 0;
  const channel = push ? "Bandeja de la app y notificación push" : "Solo bandeja de la app";
  const Icon = grades ? Bell : Megaphone;

  function send() {
    if (!ready || !confirm) return;
    const notice: Notice = {
      title: heading, body: message, push, recipients: selected.map(r => r.person.name),
      time: new Date().toLocaleString("es-BO",{ timeZone: "America/La_Paz" }),
      versions: selected.flatMap(r => r.versions), activity: grades ? label : undefined,
    };
    update({ [keyId]: { ...book, notices: [notice,...(book.notices ?? [])] } }, [{
      action:grades ? "Aviso de notas" : "Comunicado", status:"Envío simulado", activity:notice.title,
      reason:notice.recipients.length + " destinatarios · " + channel
    }]);
    setResult("Simulación registrada para " + selected.length + " estudiantes. No se enviaron mensajes reales.");
    setConfirm(false); setIds([]); setQuery(""); setTitle(""); setBody("");
  }

  return <>
    {result && <p role="status">{result}</p>}
    <div className={s.card}>
      <div className={s.row}>
        <span className={s.symbol} data-kind={grades ? "tp" : "ex"}><Icon /></span>
        <div className={s.grow}><h2>{grades ? "Notas verificadas" : "Mensaje para la clase"}</h2>
          <p>{grades ? "Solo aparecen estudiantes con notas visibles aún sin avisar en esta sesión. Cada persona recibe un único aviso por lote." :
            "Usa el comunicado para información general. Evita incluir notas o datos personales."}</p></div>
        {grades && <select aria-label="Actividad publicada" value={activity} onChange={e => {
          setActivity(e.target.value); setIds([]); setQuery(""); setResult("");
        }}><option value="">Todas las actividades</option>{tasks.map(t =>
          <option value={t.id} key={t.id}>{t.published!.code} · {t.published!.name}</option>)}</select>}
      </div>
      {!grades && admin && <div className={s.composer}>
        <label>Título<input value={title} maxLength={80} placeholder="Ej. Material para la próxima clase" onChange={e => setTitle(e.target.value)}/></label>
        <label>Mensaje · {body.length}/500<textarea value={body} rows={4} maxLength={500}
          placeholder="Escribe el comunicado…" onChange={e => setBody(e.target.value)}/></label>
      </div>}
    </div>
    {!admin && <p>Luzmin · Solo consulta. El docente decide cuándo enviar avisos y comunicados.</p>}
    <div className={s.bar}>
      <h2>Destinatarios · {people.length}</h2>
      <label className={s.search}><Search size={16}/><input type="search" placeholder="Nombre o código"
        aria-label="Buscar destinatarios" value={query} onChange={e => setQuery(e.target.value)}/></label>
      {admin && <div className={s.actions}>
        <button disabled={!matches.length} onClick={() => setIds(matches.map(r => r.person.id))}>
          {query.trim() ? "Seleccionar resultados" : "Seleccionar grupo"} ({matches.length})</button>
        <button disabled={!ids.length} onClick={() => setIds([])}>Limpiar</button>
      </div>}
    </div>
    {matches.length ? <div className={s.card} style={{maxHeight:260,overflowY:"auto"}}>
      {matches.map(({person,code,versions}) => <label className={s.row} key={person.id}>
        {admin && <input type="checkbox" checked={ids.includes(person.id)} onChange={e =>
          setIds(e.target.checked ? [...ids,person.id] : ids.filter(id => id !== person.id))}/>}
        <div className={s.grow}><h3>{person.name}</h3><p>{code}</p></div>
        {grades && <span className={s.badge} data-state="ok">{versions.length === 1 ? "1 nota verificada" : versions.length + " notas verificadas"}</span>}
      </label>)}
    </div> : <p className={s.empty}>{people.length ? "Sin coincidencias." : grades ?
      "No quedan notas verificadas pendientes de aviso en esta selección." : "No hay estudiantes activos en este grupo."}</p>}
    {admin && <>
      <div className={s.bar}><h2>Vista previa · {selected.length} seleccionados</h2>
        <label className={s.actions}><input type="checkbox" checked={push} onChange={e => setPush(e.target.checked)}/>Incluir notificación push</label>
      </div>
      <div className={s.card}><div className={s.row}>
        <div className={s.grow}><h3>{heading || "Título del comunicado"}</h3><p style={{whiteSpace:"pre-wrap"}}>{message || "Aquí verás el mensaje."}</p>
          <p>{channel}</p></div>
        <button className={s.primary} disabled={!ready} onClick={() => setConfirm(true)}><Send size={16}/>Revisar envío ({selected.length})</button>
      </div></div>
      {selected.length > matches.filter(r => ids.includes(r.person.id)).length &&
        <p role="status">La selección incluye personas fuera de la búsqueda actual. Revisa la lista antes de confirmar.</p>}
    </>}
    <h2>Envíos simulados · {history.length}</h2>
    {history.length ? <div className={s.card}>{history.map((n,i) => <details key={i} className={s.delivery}>
      <summary>{n.title} · {n.recipients.length} destinatarios · {n.time}</summary>
      <p>{n.activity} {n.push ? "Bandeja y push" : "Solo bandeja"}</p><p>{n.body}</p><p>{n.recipients.join(", ")}</p>
    </details>)}</div> : <p>Sin envíos registrados durante esta sesión.</p>}
    {confirm && ready && <Dialog title="Confirmar envío simulado" close={() => setConfirm(false)}>
      <h3>{heading}</h3><p style={{whiteSpace:"pre-wrap"}}>{message}</p>
      <p>{channel} · {selected.length} destinatarios</p>
      <div style={{maxHeight:"28vh",overflowY:"auto"}}>{selected.map(r => <p key={r.person.id}>{r.person.name} · {r.code}</p>)}</div>
      <p>Solo se registrará esta prueba en la sesión actual.</p>
      <footer><button onClick={() => setConfirm(false)}>Cancelar</button>
        <button className={s.primary} onClick={send}>Simular envío</button></footer>
    </Dialog>}
  </>;
}

export function noticeRecipients(book: Workspace["book"], students: Workspace["students"], grades = true, activity = "") {
  const tasks = book.activities.filter(t => t.published);
  const sent = new Set((book.notices ?? []).flatMap(n => n.versions));
  return students.filter(p => p.active).map(person => {
    const versions = grades ? tasks.flatMap(task => {
      const published = task.published!;
      if ((activity && task.id !== activity) || !published.scores[person.id]) return [];
      const key = JSON.stringify([task.id,person.id,published.revisions?.[person.id] ?? 0]);
      return sent.has(key) ? [] : [key];
    }) : [];
    return { person, versions, code: demoCode(person.id) };
  }).filter(row => !grades || row.versions.length);
}

