import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import s from "./evaluation.module.css";
import ui from "./submissions.module.css";

const labels={graded:"Con nota",pendingGrade:"Pendiente de calificación",pendingDelivery:"Pendiente de entrega",
  unassigned:"Sin asignar",review:"Revisar"};
type Row={localExcluded?:boolean;basis?:"zero"|"pendingDelivery";studentCode:string;displayName:string;listNumber:number;parallel:string;status:keyof typeof labels;
  issue:string;score?:number;observed?:number;state?:string;late?:boolean;resubmitted?:boolean;
  attached?:boolean;reclaimed?:boolean;returned?:boolean;deliveries?:number};
type Result={individual:boolean;sourceMax:number;title:string;max:number;rows:Row[];unmatched:number};
type Props={url:string;workId:string;ordinal:number;version:string;close:()=>void};

function events(row:Row) {
  const state=row.state==="RETURNED"?"Devuelta":row.state==="RECLAIMED_BY_STUDENT"?"Entrega anulada":
    row.state==="TURNED_IN"?"Entregada":row.state==="CREATED" || row.state==="NEW"?"Sin entregar":"";
  return [state,row.reclaimed && row.state!=="RECLAIMED_BY_STUDENT" && "Anulación previa",
    row.resubmitted && "Nueva entrega",row.late && "Con retraso",row.attached && "Con adjunto"].filter(Boolean).join(" · ");
}

export function Submissions({url,workId,ordinal,version,close}:Props) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [data,setData]=useState<Result>();
  const [error,setError]=useState("");
  const [filter,setFilter]=useState("");
  const [search,setSearch]=useState("");
  const [parallel,setParallel]=useState("");
  useEffect(()=>{
    dialog.current?.showModal();
    const controller=new AbortController();
    const endpoint=new URL(url,window.location.origin);
    endpoint.searchParams.set("resource","classroom-submissions");
    async function read() {
      const res=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json","X-Notika-Client":"web"},
        body:JSON.stringify({workId,ordinal,version}),cache:"no-store",signal:controller.signal});
      if (!res.ok) throw new Error(res.status===409?"La información cambió. Cierra esta ventana y actualiza los trabajos.":
        "No se pudo verificar la lista completa. Comprueba la conexión y vuelve a consultar.");
      const result=await res.json();
      if (!controller.signal.aborted) setData(result);
    }
    read().catch(e=>{if (!controller.signal.aborted) setError(e.message);});
    return ()=>controller.abort();
  },[url,workId,ordinal,version]);
  const rows=data?.rows ?? [];
  const normalize=(value:string)=>value.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim();
  const visible=rows.filter(r=>(!parallel || parallel===r.parallel) && (!filter || r.status===filter || (filter==="late" && r.late))
    && normalize(r.displayName+" "+r.studentCode).includes(normalize(search)));
  return <dialog ref={dialog} className={s.dialog+" "+ui.panel} onClose={close} aria-labelledby="submission-title">
    <div className={s.header}><h2 id="submission-title">Entregas y notas originales</h2>
      <button aria-label="Cerrar entregas" onClick={()=>dialog.current?.close()}><X size={18}/></button></div>
    {error?<p role="alert">{error}</p>:!data?<p role="status">Consultando Classroom y verificando inscripciones…</p>:<>
      <h3>{data.title} · {data.sourceMax} pts</h3>
      <p>{data.individual?"Destinatarios individuales":"Toda la clase"} · {rows.filter(r=>r.status==="unassigned").length} sin asignar en Classroom · {rows.filter(r=>r.localExcluded).length} excluidos en Notika</p>
      <p>Solo lectura · Los puntos se muestran tal como los asignó el docente. No se guardan ni se publican notas.</p>
      {data.unmatched>0 && <p role="alert">Registros de Google sin inscripción vinculada · {data.unmatched}. Revisa las correspondencias de la clase.</p>}
      <div className={ui.tools}>
        <input type="search" aria-label="Buscar por nombre o código" placeholder="Buscar por nombre o código" value={search} onChange={e=>setSearch(e.target.value)}/>
        <select aria-label="Paralelo de las entregas" value={parallel} onChange={e=>setParallel(e.target.value)}>
          <option value="">Todos los paralelos</option>
          {[...new Set(rows.map(r=>r.parallel))].map(p=><option key={p}>{p}</option>)}
        </select>
        <select aria-label="Estado de entrega o nota" value={filter} onChange={e=>setFilter(e.target.value)}>
          <option value="">Todos los estados</option>
          {Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v} ({rows.filter(r=>r.status===k).length})</option>)}
          <option value="late">Con retraso ({rows.filter(r=>r.late).length})</option>
        </select>
      </div>
      <p aria-live="polite">Mostrando {visible.length} de {rows.length} inscritos</p>
      <div className={ui.scroll}><table><thead><tr><th>Estudiante</th><th>Entrega</th><th>Estado</th><th>Nota original</th></tr></thead>
        <tbody>{visible.map(r=><tr key={r.studentCode}>
          <th scope="row">{r.displayName}<small>{r.parallel} · N.º {r.listNumber} · {r.studentCode}</small></th>
          <td>{events(r) || "—"}</td>
          <td><span className={s.badge} data-state={r.issue?"error":r.status==="graded"?"ok":r.status==="unassigned"?"off":"draft"}>{labels[r.status]}</span>
            {r.localExcluded && <small>Excluido en Notika</small>}
            {r.issue && <small>{r.issue}</small>}</td>
          <td>{r.localExcluded?"Excluido":r.basis?<>{r.basis==="zero"?"0 / "+data.sourceMax:"—"}<small>Notika · 1 / {data.max}</small></>:r.score!==undefined?<strong>{r.score} / {data.sourceMax}</strong>:r.observed!==undefined?"Revisar · "+r.observed:"—"}</td>
        </tr>)}</tbody>
      </table></div>
      {!visible.length && <p>{rows.length?"Sin coincidencias para estos filtros.":"No hay estudiantes con matrícula e inscripción vigentes."}</p>}
    </>}
  </dialog>;
}
