import {NoticeHistory} from "./NoticeHistory";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {classesForCourse} from "../subjects/classes";
import {AnnouncementFields} from "./Notices";
import {terms} from "../periods/calendar";
import {canSendNotice,directoryError,type Announcement,validAnnouncement,filterPeople,noticeUrl,prepareNotice,StaleNotice,type Roster,type Scope} from "./noticeClient";
import s from "./evaluation.module.css";
import ui from "./submissions.module.css";

type Props={scope:Scope;mode:"counter"|"publications"|"send"|"announcement";action?:string};
export function GradeNotices(props:Props){
  const {id,year,courseId,subjectId,ordinal}=props.scope;
  const prefix=["aviso",id,year,courseId,subjectId,ordinal,""].join("-");
  return <Pending key={prefix+props.mode+props.action} {...props} prefix={prefix}/>;
}

function Pending({scope,mode,action,prefix}:Props & {prefix:string}){
  const {id,year,courseId,subjectId,ordinal}=scope;
  const announcement=mode==="announcement";
  const [draft,setDraft]=useState({title:"",message:""});
  const [data,setData]=useState<Roster|null>();
  const [failure,setFailure]=useState("");
  const [revision,refresh]=useState(0);
  const [sent,setSent]=useState(0);
  const [person,choose]=useState("");
  useEffect(()=>{
    const controller=new AbortController();
    const {signal}=controller;
    async function load(){
      const matches=(await classesForCourse(id,year,courseId)).filter(c=>c.subjectActive && c.subjectId===subjectId);
      if(matches.length!==1)throw new Error("Revisa la asignación de la materia al paralelo seleccionado.");
      const classId=matches[0].id;
      const url=noticeUrl({id,year,courseId,subjectId,ordinal},classId,announcement?"announcement-recipients":"notice-recipients");
      const res=await fetch(url,{cache:"no-store",signal});
      if(!res.ok)throw new Error(directoryError(res.status));
      const list:Roster=await res.json();
      if(![1,2,3].includes(list.currentOrdinal) || list.institutionId!==id || list.academicYear!==Number(year) || list.ordinal!==ordinal ||
        list.kind!==(announcement?"announcement":"grades") || list.classId!==classId || list.recipientCount!==list.recipients.length ||
        list.recipients.some(p=>p.courseId!==courseId))throw new Error("La respuesta de la API no corresponde a esta selección. Actualiza la página y verifica la versión del servidor.");
      if(!signal.aborted)setData(list);
    }
    load().catch(error=>{
      if(signal.aborted)return;
      setFailure(error instanceof Error && error.constructor===Error ? error.message : directoryError(0));
      setData(null);
    });
    return ()=>controller.abort();
  },[id,year,courseId,subjectId,ordinal,revision,announcement]);

  function reload(count=0){
    if(count)setDraft({title:"",message:""});
    setSent(count);setData(undefined);choose("");refresh(v=>v+1);
  }
  useEffect(()=>{
    if(mode!=="counter")return;
    function update(){refresh(v=>v+1);}
    window.addEventListener("focus",update);
    return ()=>window.removeEventListener("focus",update);
  },[mode]);
  if(mode==="counter")return data?.recipientCount ?? (data===null?"N/D":"…");
  const initial=!revision && action?.startsWith(prefix)?action.slice(prefix.length):"";
  return <div className={s.card+" "+ui.preview}>
    {sent>0 && <p role="status">{announcement?"Comunicado enviado a la bandeja de Notika":"Avisos registrados en la bandeja de Notika"} · {sent} {sent===1?"destinatario":"destinatarios"}</p>}
    {data===undefined?<p role="status">Consultando destinatarios…</p>:data===null?
      <p role="alert">{failure} <button onClick={()=>reload()}>Reintentar</button></p>:<>
      {mode!=="publications" && <NoticeHistory scope={scope} classId={data.classId} kind={data.kind}/>}
      <div className={s.bar}><h2>{announcement?"Estudiantes activos":"Estudiantes por avisar"} · {data.recipientCount}</h2>
        {mode==="publications" || !data.recipientCount ? <button onClick={()=>reload()}>{announcement?"Actualizar lista":"Actualizar pendientes"}</button> : null}
      </div>
      {!canSendNotice(data) && <div className={s.note} role="status">
        <div>Solo consulta. Está vigente el {terms[data.currentOrdinal-1]} de {year}. Para enviar, selecciona ese trimestre o uno anterior.
          Si ya corresponde el {terms[ordinal-1]}, revisa <Link href="/gestiones">Gestión y trimestres</Link>.</div>
      </div>}
      {announcement?<p>La lista incluye estudiantes sin notas publicadas. Los comunicados no afectan los avisos de calificaciones.</p>:
        <p>Solo se incluyen calificaciones publicadas y verificadas que aún no se avisaron.</p>}
      {mode==="publications"?<div className={ui.tools}>
        <select aria-label="Preparar aviso individual" value={person} onChange={e=>choose(e.target.value)}>
          <option value="">Sin preselección</option>
          {data.recipients.map(p=><option key={p.userId} value={p.userId}>{p.displayName} · {p.studentCode}</option>)}
        </select>
        <Link href={person?"/notificaciones?accion="+prefix+person:"/notificaciones"}>Preparar aviso</Link>
      </div>:<>
        {!revision && action?.startsWith("aviso-") && !data.recipients.some(p=>p.userId===initial) &&
          <p role="alert">La preselección ya no corresponde a los pendientes de este curso y trimestre.</p>}
        {data.recipientCount>0 && <Composer scope={scope} data={data} initial={initial} reload={reload} draft={announcement?draft:undefined} setDraft={setDraft}/>}
      </>}
    </>}
  </div>;
}

function Composer({scope,data,initial,reload,draft,setDraft}:{draft?:Announcement;setDraft:(value:Announcement)=>void;scope:Scope;data:Roster;initial:string;reload:(count?:number)=>void}){
  const announcement=data.kind==="announcement";
  const [activity,setActivity]=useState("");
  const [search,setSearch]=useState("");
  const [selected,setSelected]=useState(()=>new Set(data.recipients.filter(p=>p.userId===initial).map(p=>p.userId)));
  const [review,setReview]=useState<Awaited<ReturnType<typeof prepareNotice>>>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const dialog=useRef<HTMLDialogElement>(null);
  const group=filterPeople(data.recipients,activity,"");
  const visible=filterPeople(group,"",search);
  const preview=review?.preview;
  const [push,setPush]=useState(false);
  const pilot=data.pushUserId && group.some(p=>p.userId===data.pushUserId);
  const eligible=!!pilot && !!data.pushUserId && selected.size===1 && selected.has(data.pushUserId);
  function select(ids:Set<string>){
    setSelected(ids);
    setPush(false);
  }
  const stale=error==="stale";
  useEffect(()=>{if(review)dialog.current?.showModal();},[review]);

  async function prepare(){
    setBusy(true);setError("");
    try{setReview(await prepareNotice(scope,data.classId,activity,[...selected],draft,push && eligible));}
    catch{setError("No se pudo preparar la vista previa. Vuelve a intentarlo.");}
    finally{setBusy(false);}
  }
  async function send(){
    if(!review || busy || stale)return;
    setBusy(true);
    try{reload(await review.confirm());}
    catch(e){setError(e instanceof StaleNotice?"stale":"No se pudo comprobar el envío. Reintenta esta misma confirmación para evitar duplicados.");}
    finally{setBusy(false);}
  }
  function cancel(){if(!busy){setReview(undefined);setError("");}}
  return <>
    {canSendNotice(data) && (draft?<AnnouncementFields value={draft} onChange={setDraft} disabled={busy}/>:<p>Cada estudiante recibirá un solo aviso en su bandeja de Notika. Cambiar de actividad limpia la selección.</p>)}
    <div className={ui.tools}>
      {!announcement && <select disabled={busy} aria-label="Actividad" value={activity} onChange={e=>{setActivity(e.target.value);select(new Set());}}>
        <option value="">Todas las actividades pendientes</option>
        {data.activities.map(a=><option value={a.id} key={a.id}>{a.code} · {a.title}</option>)}
      </select>}
      <label className={s.search}><input disabled={busy} type="search" placeholder="Buscar por nombre o código" aria-label="Buscar por nombre o código" value={search} onChange={e=>setSearch(e.target.value)}/></label>
    </div>
    {canSendNotice(data) && <div className={ui.tools}>
      {pilot && <button disabled={busy} onClick={()=>{setSearch("");select(new Set([data.pushUserId!]));}}>Seleccionar solo el emulador</button>}
      <button disabled={busy || !visible.length} onClick={()=>select(new Set([...selected,...visible.map(p=>p.userId)]))}>Marcar resultados ({visible.length})</button>
      <button disabled={busy || !group.length} onClick={()=>select(new Set(group.map(p=>p.userId)))}>Marcar todo el paralelo ({group.length})</button>
      <button disabled={busy} onClick={()=>select(new Set())}>Limpiar selección</button>
      <button disabled={busy || !!selected.size} onClick={()=>reload()}>{announcement?"Actualizar lista":"Actualizar pendientes"}</button>
    </div>}
    <div className={ui.scroll}><table>
      <thead><tr><th>Estudiante</th><th>Código</th>{!announcement && <th>Actividades pendientes</th>}</tr></thead>
      <tbody>{visible.map(p=><tr key={p.userId}><td><label>
        {canSendNotice(data) && <input type="checkbox" checked={selected.has(p.userId)} disabled={busy} onChange={e=>{
          const next=new Set(selected);
          if(e.target.checked)next.add(p.userId);else next.delete(p.userId);
          select(next);
        }}/>} {p.displayName}</label>{p.userId===data.pushUserId && <small>Android vinculado</small>}</td><td>{p.studentCode}</td>
        {!announcement && <td>{data.activities.filter(a=>p.activityIds.includes(a.id) && (!activity || a.id===activity)).map(a=>a.code).join(", ")}</td>}</tr>)}
      {!visible.length && <tr><td colSpan={announcement?2:3}>Sin resultados para estos filtros.</td></tr>}</tbody>
    </table></div>
    {canSendNotice(data) && <>
    <p aria-live="polite">Seleccionados · {selected.size} en total · {selected.size-visible.filter(p=>selected.has(p.userId)).length} fuera de la búsqueda</p>
    {pilot && <div className={s.note}>
      <label><input type="checkbox" disabled={!eligible || busy} checked={eligible && push}
        onChange={e=>setPush(e.target.checked)}/> Enviar también un aviso al emulador</label>
      <p>{eligible?"El aviso solo indicará que hay un mensaje nuevo.":"Selecciona únicamente al estudiante vinculado al emulador para activar el aviso."}</p>
    </div>}
    <p>Al confirmar, cada destinatario recibirá el mensaje en la bandeja de Notika.</p>
    {!review && error && <p role="alert">{error}</p>}
    <button className={s.primary} disabled={busy || !selected.size || (announcement && (!draft || !validAnnouncement(draft)))} onClick={prepare}>Vista previa</button>
    {preview && <dialog className={s.dialog+" "+ui.panel} ref={dialog} aria-label={announcement?"Vista previa del comunicado":"Vista previa del aviso"} onCancel={e=>{e.preventDefault();cancel();}}>
      <h2>{preview.title}</h2><p style={{whiteSpace:"pre-wrap"}}>{preview.message}</p>
      <p>{preview.channels.includes("push")?"Bandeja de Notika y aviso al emulador. Android solo mostrará que hay un mensaje nuevo.":"Solo bandeja de Notika. Sin notificación al celular."}</p>
      <h3>{preview.recipientCount} destinatarios{!announcement && <> · {preview.pendingCount} calificaciones</>}</h3>
      <div className={ui.scroll}>
        {preview.recipientCount>0 && <table>
          <thead><tr><th>Destinatario</th><th>Código</th>{!announcement && <th>Actividades</th>}</tr></thead>
          <tbody>{preview.recipients.map(p=><tr key={p.userId}><td>{p.displayName}</td><td>{p.studentCode}</td>
            {!announcement && <td>{preview.activities.filter(a=>p.activityIds.includes(a.id)).map(a=>a.code).join(", ")}</td>}</tr>)}</tbody>
        </table>}
        {preview.exclusions.map(x=><p key={x.userId}>Excluido · {data.recipients.find(p=>p.userId===x.userId)?.displayName} · {x.reason==="noPendingGrades"?"Sin pendientes":"Ya no corresponde al grupo"}</p>)}
      </div>
      {error && <p role="alert">{stale?"La vista previa cambió. Actualiza la lista antes de continuar.":error}</p>}
      <footer><button disabled={busy} onClick={cancel}>Cancelar</button>
        {stale || !preview.recipientCount?<button onClick={()=>reload()}>{announcement?"Actualizar lista":"Actualizar pendientes"}</button>:
          <button className={s.primary} disabled={busy} onClick={send}>{busy?"Confirmando…":error?"Reintentar confirmación":"Confirmar envío ("+preview.recipientCount+")"}</button>}
      </footer>
    </dialog>}
    </>}
  </>;
}
