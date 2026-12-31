import {SyncGrades} from "./SyncGrades";
import {useEffect,useRef,useState} from "react";
import s from "./evaluation.module.css";
import ui from "./submissions.module.css";

const states={create:"Altas",change:"Cambios",same:"Coincidencias",conflict:"Conflictos",excluded:"Exclusiones"};
type Status=keyof typeof states;
const actions:Record<string,string>={proposed:"Propuesta",approved:"Aprobada",rejected:"Rechazada",superseded:"Sustituida",
  published:"Publicada",verified:"Verificada",written:"Escrita",failed:"Falló",readFailed:"Lectura fallida",
  "sync.started":"Envío iniciado","sync.written":"Envío confirmado","sync.unknown":"Envío sin confirmar",
  "sync.verified":"Envío verificado","sync.failed":"Envío fallido","sync.mismatch":"Discrepancia en Sheets"};
type Cell={trace?:{revision:number;at:string;action:string;role?:string}[];verifyKey?:string;syncKey?:string;decision?:"syncing"|"approved"|"rejected"|"pending"|"";key?:string;revision?:number;status:Status;address:string;current:number|string|null;original:number|null;proposal:number|null;published:number|null;reason:string;detail:string};
type Student={name:string;parallel:string;studentCode:string;tab:string;cells:Cell[]};
type Activity={code:string;title:string;category:string};
type Heading={tab:string;code:string;column:string;title:string;date:string;currentDate:string;currentTitle:string;status:string};
type Plan={students:Student[];activities:Activity[];headers:Heading[]};
type Props={onDismiss?:()=>void;endpoint:string;fileId:string;classId:string;ordinal:number;name:string};
const display=(v:Cell["current"])=>v==null || v===""?"—":String(v);
const headerLabels:Record<string,string>={same:"Coincide",pending:"Por completar",conflict:"Revisar valor o formato",capacity:"Sin columna",template:"Plantilla incompatible",source:"Revisar Classroom",ambiguous:"Columna ambigua"};
const normalize=(v:string)=>v.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim();

export function SyncPreview(props:Props){
  const [open,toggle]=useState(false);
  return <div className={ui.tools}>
    <button className={s.primary} onClick={()=>toggle(true)}>Vista previa de sincronización</button>
    {open && <Preview {...props} close={()=>{toggle(false);props.onDismiss?.();}}/>}
  </div>;
}

function Preview({endpoint,fileId,classId,ordinal,name,close}:Props & {close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const detail=useRef<HTMLDialogElement>(null);
  const confirmation=useRef<HTMLDialogElement>(null);
  const [selected,choose]=useState<string[]>([]);
  const [decision,decide]=useState<"approved"|"rejected">("approved");
  const [reason,explain]=useState("");
  const [busy,lock]=useState(false);
  const [message,report]=useState("");
  const [plan,set]=useState<Plan>();
  const [error,notify]=useState("");
  const [attempt,reload]=useState(0);
  const [tab,select]=useState("");
  const [query,search]=useState("");
  const [activity,pick]=useState("");
  const [status,filter]=useState("");
  const [headers,show]=useState(false);
  const [focus,inspect]=useState<{student:Student;cell:Cell;work:Activity}>();
  useEffect(()=>{dialog.current?.showModal();},[]);
  useEffect(()=>{
    const controller=new AbortController();
    async function read(){
      const res=await fetch(endpoint,{cache:"no-store",signal:controller.signal});
      const value=await res.json();
      if(!res.ok || value.fileId!==fileId || value.classId!==classId || value.ordinal!==ordinal ||
        !Array.isArray(value.activities) || !Array.isArray(value.headers) || !Array.isArray(value.students) ||
        value.students.some((p:Student)=>p.cells.length!==value.activities.length))throw new Error();
      if(!controller.signal.aborted)set(value);
    }
    read().catch(()=>{if(!controller.signal.aborted)notify("No se pudo verificar la vista previa. Revisa los vínculos, la plantilla y el acceso a Google.");});
    return ()=>controller.abort();
  },[attempt,endpoint,fileId,classId,ordinal]);
  const columns=(plan?.activities??[]).map((a,i)=>({...a,i})).filter(a=>!activity || a.code===activity);
  const students=(plan?.students??[]).filter(p=>(!tab || p.tab===tab) && normalize(p.name+" "+p.studentCode).includes(normalize(query)));
  const cells=students.flatMap(p=>columns.map(a=>p.cells[a.i]));
  const visible=students.filter(p=>columns.some(a=>!status || p.cells[a.i].status===status));
  const eligible=cells.flatMap(c=>c.key && (!status || c.status===status)?[c.key]:[]);
  const marked=eligible.filter(k=>selected.includes(k));
  const rows=visible.flatMap(p=>columns.flatMap(a=>{
    const cell=p.cells[a.i];
    return cell.key && marked.includes(cell.key)?[{p,a,cell}]:[];
  }));
  const approved=visible.flatMap(p=>columns.flatMap(a=>{
    const c=p.cells[a.i];
    return c.syncKey && c.decision==="approved" && c.proposal!=null && c.revision && (!status || c.status===status)?
      [{key:c.syncKey,student:p.name,tab:p.tab,cell:c.address,activity:a.code,current:c.current,score:c.proposal,revision:c.revision}]:[];
  }));
  function prepare(value:"approved"|"rejected"){
    decide(value);explain(value==="approved"?"Revisión de calificaciones":"");
    confirmation.current?.showModal();
  }
  async function save(){
    if(!marked.length || busy || !reason.trim())return;
    lock(true);report("");
    try{
      const res=await fetch(endpoint.replace("resource=sync-preview","resource=decisions"),{
        method:"POST",cache:"no-store",headers:{"Content-Type":"application/json","X-Notika-Client":"web"},
        body:JSON.stringify({confirmed:true,keys:marked,decision,reason:reason.trim()})});
      const result=await res.json();
      if(!res.ok || result.saved!==marked.length || result.decision!==decision)throw new Error();
      report(result.saved+(decision==="approved"?" propuestas aprobadas.":" propuestas rechazadas.")+" Sheets y las publicaciones siguen intactos.");
    }catch{
      report("No se confirmó la decisión. Comprueba el estado actualizado antes de volver a seleccionar.");
    }finally{
      lock(false);confirmation.current?.close();choose([]);set(undefined);inspect(undefined);reload(n=>n+1);
    }
  }
  const headings=(plan?.headers??[]).filter(h=>(!tab || h.tab===tab) && (!activity || h.code===activity));
  const tabs=Array.from(new Set([...(plan?.headers??[]).map(h=>h.tab),...(plan?.students??[]).map(p=>p.tab)].filter(Boolean)));
  return <dialog ref={dialog} className={s.dialog+" "+ui.sheet+" "+ui.preview} onClose={close} aria-label="Vista previa de sincronización">
    <div className={s.bar}><h2>Vista previa de sincronización</h2><div className={s.actions}>
      <button disabled={!plan && !error} onClick={()=>{choose([]);report("");set(undefined);notify("");inspect(undefined);select("");pick("");filter("");search("");reload(n=>n+1);}}>Actualizar</button>
      <button onClick={close}>Cerrar</button>
    </div></div>
    <p>{name} · Aprobar guarda la decisión en Notika. Sincronizar requiere tu contraseña y publica solo las notas que coincidan al releer Sheets.</p>
    {message && <p role="status">{message}</p>}
    {!plan?<p role="status">{error||"Comparando Notika con Google Sheets…"}</p>:<>
      <div className={ui.tools}>
        <button aria-pressed={!headers} onClick={()=>show(false)}>Calificaciones</button>
        <button aria-pressed={headers} onClick={()=>show(true)}>Encabezados ({headings.length})</button>
        <select aria-label="Pestaña del registro" value={tab} onChange={e=>{choose([]);select(e.target.value);}}>
          <option value="">Todas las pestañas</option>{tabs.map(t=><option key={t}>{t}</option>)}
        </select>
        <select aria-label="Actividad del registro" value={activity} onChange={e=>{choose([]);pick(e.target.value);}}>
          <option value="">Todas las actividades</option>{plan.activities.map((a,i)=><option key={i} value={a.code}>{a.code}</option>)}
        </select>
        {!headers && <input aria-label="Buscar estudiante" placeholder="Nombre o SIGLA" value={query} onChange={e=>{choose([]);search(e.target.value);}}/>}
      </div>
      {headers?<div className={ui.scroll}><table aria-label="Comparación de encabezados">
        <thead><tr><th>Pestaña</th><th>Actividad</th><th>Fecha actual → propuesta</th><th>Título actual → propuesta</th><th>Estado</th></tr></thead>
        <tbody>{headings.map((h,i)=><tr key={i}><td>{h.tab}</td><td>{h.code}</td>
          <td>{h.column && h.column+"4 · "}{display(h.currentDate)} → {h.date?h.date.split("-").reverse().join("/"):"Sin fecha, conservar"}</td>
          <td>{h.column && h.column+"5 · "}{display(h.currentTitle)} → {display(h.title)}</td>
          <td>{headerLabels[h.status]??"Revisar"}</td></tr>)}</tbody></table></div>:<>
        <div className={ui.tools}>
          <button aria-pressed={!status} onClick={()=>{choose([]);filter("");}}>Todas ({cells.length})</button>
          {Object.entries(states).map(([k,v])=><button key={k} data-action={k} aria-pressed={status===k} onClick={()=>{choose([]);filter(k);}}>
            <span className={ui.dot}/>{v} ({cells.filter(c=>c.status===k).length})</button>)}
        </div>
        <div className={ui.tools}>
          <button disabled={!eligible.length} onClick={()=>choose(eligible)}>Seleccionar válidas visibles ({eligible.length})</button>
          <button disabled={!marked.length} onClick={()=>choose([])}>Limpiar selección</button>
          <button className={s.primary} disabled={!marked.length} onClick={()=>prepare("approved")}>Aprobar ({marked.length})</button>
          <button disabled={!marked.length} onClick={()=>prepare("rejected")}>Rechazar ({marked.length})</button>
        </div>
        <div className={ui.tools}><SyncGrades name={name} endpoint={endpoint.replace("resource=sync-preview","resource=sync")}
          pending={cells.flatMap(c=>c.verifyKey && (!status || c.status===status)?[c.verifyKey]:[])} rows={approved} refresh={text=>{report(text);choose([]);set(undefined);inspect(undefined);reload(n=>n+1);}}/></div>
        <p>{visible.length} estudiantes · Sheets → propuesta. Selecciona una celda para ver el original, la publicación y el motivo.</p>
        {visible.length>0 && <div className={ui.scroll+" "+ui.matrix}><table aria-label="Comparación de notas">
          <thead><tr><th rowSpan={1}>Estudiante</th>{columns.map(a=><th key={a.i} title={a.title}>{a.code}</th>)}</tr></thead>
          <tbody>{visible.map(p=><tr key={p.studentCode}><th scope="row">{p.name}<small>{p.tab||p.parallel} · {p.studentCode}</small></th>
            {columns.map(a=>{
              const c=p.cells[a.i];
              return <td key={a.i} data-selected={!!c.key && marked.includes(c.key)}>{status && status!==c.status?"—":<>
                {c.key && <input type="checkbox" aria-label={"Seleccionar "+p.tab+" "+c.address+" "+a.code}
                  checked={marked.includes(c.key)} onChange={e=>choose(e.target.checked?[...marked,c.key!]:marked.filter(k=>k!==c.key))}/>}
                {c.decision==="syncing" && <small>Pendiente de verificación</small>}
                {c.decision==="approved" && <small>Aprobada</small>}
                {c.decision==="rejected" && <small>Rechazada</small>}
                <button data-action={c.status} title={c.detail}
                onClick={()=>{inspect({student:p,cell:c,work:a});detail.current?.showModal();}}>
                <strong>{display(c.current)} → {display(c.proposal)}</strong>
                <span>{c.address||"Sin destino"} · {states[c.status]}</span></button></>}</td>;
            })}</tr>)}</tbody>
        </table></div>}
      </>}
    </>}
    <dialog ref={confirmation} className={s.dialog+" "+ui.panel} aria-label="Confirmar decisión" onCancel={e=>{if(busy)e.preventDefault();}} onClose={e=>e.stopPropagation()}>
      <h3>{decision==="approved"?"Aprobar":"Rechazar"} {marked.length} propuestas</h3>
      <p>{decision==="approved"?"Quedarán pendientes de sincronización.":"Se descartará cada borrador. Se conserva la última publicación o la ausencia de nota y el historial."} No se escribe en Sheets.</p>
      <div className={ui.scroll}><table><thead><tr><th>Estudiante</th><th>Destino</th><th>Actividad</th><th>Publicada</th><th>Propuesta</th><th>Revisión</th></tr></thead>
        <tbody>{rows.map(({p,a,cell})=><tr key={cell.key}><td>{p.name}</td><td>{p.tab} · {cell.address}</td><td>{a.code}</td>
          <td>{display(cell.published)}</td><td>{display(cell.proposal)}</td><td>{cell.revision}</td></tr>)}</tbody>
      </table></div>
      <label>Motivo de la decisión <input disabled={busy} value={reason} maxLength={250} onChange={e=>explain(e.target.value)}/></label>
      <footer><button disabled={busy} onClick={()=>confirmation.current?.close()}>Cancelar</button>
        <button disabled={busy || !reason.trim() || !marked.length} onClick={()=>void save()}>{busy?"Validando…":decision==="approved"?"Confirmar aprobación":"Confirmar rechazo"}</button></footer>
    </dialog>
    <dialog ref={detail} className={s.dialog} aria-label="Detalle de calificación" onClose={e=>e.stopPropagation()}>
      {focus && <><h3>{focus.student.name}</h3><p>{focus.work.code} · {focus.work.title}</p>
        <p>{focus.student.tab} · {focus.cell.address||"Sin destino verificado"}</p>
        <div className={s.row}><strong>Sheets</strong>{display(focus.cell.current)}</div>
        <div className={s.row}><strong>Original de Classroom</strong>{display(focus.cell.original)}</div>
        <div className={s.row}><strong>Propuesta</strong>{display(focus.cell.proposal)}</div>
        <div className={s.row}><strong>Última publicación</strong>{display(focus.cell.published)}</div>
        <p>{focus.cell.detail}</p>{focus.cell.proposal!=null && <p>{focus.cell.reason}</p>}
        {!!focus.cell.trace?.length && <details><summary>Historial por revisión</summary>
          <ol>{focus.cell.trace.map((event,i)=><li key={i}>Rev. {event.revision} · {actions[event.action]??event.action} · {event.role==="owner"?"Administrador":event.role==="assistant"?"Luzmin":"Sistema"} · {new Date(event.at).toLocaleString("es-BO",{timeZone:"America/La_Paz"})}</li>)}</ol>
        </details>}</>}
      <footer><button onClick={()=>detail.current?.close()}>Volver a la tabla</button></footer>
    </dialog>
  </dialog>;
}
