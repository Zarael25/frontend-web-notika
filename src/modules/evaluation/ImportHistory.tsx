import {useEffect, useState} from "react";
import s from "./evaluation.module.css";

type Batch={startedAt:string;summary:{ordinal:number;activities:number;created:number;changed:number;
  unchanged:number;conflicts:number;pending:number;renamed:number;excluded:number}};

export function ImportHistory({url,ordinal}:{url:string;ordinal:number}){
  const [batches,setBatches]=useState<Batch[]|null>();
  useEffect(()=>{
    const controller=new AbortController();
    const endpoint=new URL(url,window.location.origin);
    endpoint.searchParams.set("resource","classroom-imports");
    async function read(){
      const res=await fetch(endpoint,{cache:"no-store",signal:controller.signal});
      if(!res.ok) throw new Error();
      const rows:Batch[]=await res.json();
      if(!controller.signal.aborted) setBatches(rows.filter(b=>b.summary.ordinal===ordinal));
    }
    read().catch(()=>{if(!controller.signal.aborted)setBatches(null);});
    return ()=>controller.abort();
  },[url,ordinal]);
  return <details className={s.note}><summary>Historial de importaciones · {ordinal}.º trimestre</summary>
    {batches===null?<p>No se pudo consultar el historial.</p>:!batches?<p>Consultando…</p>:
      !batches.length?<p>Sin registros de este trimestre en los últimos 30 lotes de la clase.</p>:
      batches.map(({summary:b,startedAt},i)=><div key={startedAt+i} className={s.row}>
        <strong>{new Date(startedAt).toLocaleString("es-BO")} · {b.activities} actividades</strong>
        <p>{b.created} altas · {b.changed} cambios · {b.unchanged} sin cambios · {b.conflicts} conflictos · {b.excluded} sin asignar · {b.pending} pendientes · {b.renamed} títulos actualizados</p>
      </div>)}
  </details>;
}
