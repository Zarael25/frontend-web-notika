import {useEffect,useRef,useState} from "react";
import {loadHistory,retryHistory,StaleNotice,type HistoryScope,type NoticeBatch,type Delivery} from "./noticeClient";
import s from "./evaluation.module.css";
import ui from "./submissions.module.css";
import h from "./history.module.css";

const mobile:Record<Delivery["push"],string>={
  off:"No solicitado",unknown:"Sin registro",pending:"Pendiente",processing:"En proceso",
  accepted:"Aceptado por Expo",uncertain:"Envío sin verificar",
  skipped:"Omitido",simulated:"Simulado",failed:"Falló",unregistered:"Dispositivo dado de baja",
};
const inbox={pending:"Pendiente",failed:"Falló",delivered:"Disponible",read:"Disponible"};
const date=new Intl.DateTimeFormat("es-BO",{dateStyle:"short",timeStyle:"short",timeZone:"America/La_Paz"});
function when(value:string){return date.format(new Date(value));}
function channels(row:Delivery){
  return [row.retryInbox?"Bandeja":"",row.retryPush?"Aviso móvil":""].filter(Boolean).join(" y ");
}

export function NoticeHistory(props:HistoryScope){
  const [open,setOpen]=useState(false);
  return <div className={h.history}>
    <button aria-expanded={open} onClick={()=>setOpen(v=>!v)}>
      {open?"Ocultar historial":"Ver historial de envíos"}
    </button>
    {open && <HistoryList {...props}/>}
  </div>;
}

function HistoryList(props:HistoryScope){
  const {scope,classId,kind}=props;
  const {id,year,subjectId,courseId,ordinal}=scope;
  const [version,refresh]=useState(0);
  const [batches,setBatches]=useState<NoticeBatch[]|null>();
  const [selected,select]=useState<NoticeBatch>();
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const [feedback,report]=useState("");
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const controller=new AbortController();
    const {signal}=controller;
    loadHistory({scope:{id,year,subjectId,courseId,ordinal},classId,kind},signal)
      .then(rows=>{if(!signal.aborted)setBatches(rows);})
      .catch(()=>{if(!signal.aborted)setBatches(null);});
    return ()=>controller.abort();
  },[id,year,subjectId,courseId,ordinal,classId,kind,version]);
  useEffect(()=>{if(selected)dialog.current?.showModal();},[selected]);

  function reload(){
    select(undefined);setBatches(undefined);refresh(n=>n+1);
  }
  async function retry(){
    if(!selected || lock.current)return;
    lock.current=true;setBusy(true);
    try{
      const result=await retryHistory(props,selected);
      report("Entregas en bandeja · "+result.inboxCount+(result.pushCount?" · Avisos móviles solicitados · "+result.pushCount:"")+". Revisa el resultado por estudiante.");
    }catch(error){
      report(error instanceof StaleNotice?"El estado cambió. Revisa el historial actualizado.":
        "No se pudo comprobar el resultado. Revisa el historial antes de volver a intentar.");
    }finally{
      lock.current=false;setBusy(false);reload();
    }
  }
  return <>
    <div className={s.bar}>
      <h2>{kind==="grades"?"Avisos de calificaciones":"Comunicados"} · Historial del paralelo</h2>
      <button disabled={busy || batches===undefined} onClick={()=>{report("");reload();}}>Actualizar historial</button>
    </div>
    {feedback && <p role="status">{feedback}</p>}
    {batches===undefined?<p role="status">Consultando envíos…</p>:batches===null?
      <p role="alert">No se pudo consultar el historial. Actualiza para reintentar.</p>:!batches.length?
      <p>Aún no hay envíos de este tipo en el paralelo y trimestre seleccionados.</p>:<>
      <p>Hora de Bolivia. «Disponible» confirma la entrega en bandeja. «Aceptado por Expo» indica que Expo recibió la solicitud. La recepción en el dispositivo se comprueba por separado. «Simulado» identifica una prueba sin envío.</p>
      {batches.map(batch=>{
        const rows=batch.recipients;
        const pending=rows.filter(r=>r.retryInbox || r.retryPush);
        return <details key={batch.batchId}>
          <summary>{when(batch.authorizedAt)} · {batch.title}
            <small>{rows.length} destinatarios · {rows.filter(r=>r.deliveredAt).length} en bandeja · {rows.filter(r=>r.readAt).length} leídos
              {pending.length>0 && " · "+pending.length+" para reintentar"}</small>
          </summary>
          <p className={h.message}>{batch.message}</p>
          <div className={ui.scroll}><table>
            <thead><tr><th>Estudiante</th><th>Bandeja</th><th>Lectura</th><th>Celular</th><th>Reintento disponible</th></tr></thead>
            <tbody>{rows.map(row=><tr key={row.id}>
              <td>{row.displayName}<small>{row.studentCode}</small></td>
              <td>{inbox[row.inbox]}{row.deliveredAt && <small>{when(row.deliveredAt)}</small>}</td>
              <td>{row.readAt?<>Leído<small>{when(row.readAt)}</small></>:row.deliveredAt?"Sin leer":"—"}</td>
              <td>{mobile[row.push]}{row.pushAttemptedAt && <small>{when(row.pushAttemptedAt)}</small>}</td>
              <td>{channels(row)||"—"}{row.retriedAt && <small>Último · {when(row.retriedAt)}</small>}</td>
            </tr>)}</tbody>
          </table></div>
          {batch.stamp && pending.length>0 && <button disabled={busy} onClick={()=>select(batch)}>Revisar reintento ({pending.length})</button>}
        </details>;
      })}
    </>}
    {selected && <dialog className={s.dialog} ref={dialog} aria-label="Confirmar reintento" onCancel={e=>{e.preventDefault();if(!busy)select(undefined);}}>
      <h2>Reintentar entregas pendientes</h2>
      <p>{selected.title} · {when(selected.authorizedAt)}</p>
      <p className={h.message}>{selected.message}</p>
      <p>Solo se procesarán estos canales. La entrega en bandeja es real.</p>
      <ul>{selected.recipients.filter(r=>r.retryInbox || r.retryPush).map(r=>
        <li key={r.id}>{r.displayName} · {r.studentCode} · {channels(r)}</li>)}</ul>
      <footer>
        <button disabled={busy} onClick={()=>select(undefined)}>Cancelar</button>
        <button disabled={busy} className={s.primary} onClick={retry}>{busy?"Procesando…":"Confirmar reintento"}</button>
      </footer>
    </dialog>}
  </>;
}
