import { useEffect, useRef, useState } from "react";
import s from "./evaluation.module.css";
import ui from "./submissions.module.css";

import { actions, states, readPreview, previewGrid, type Row, type Work, type Result } from "./readPreview";
type Props={saved:(message:string)=>void;url:string;ordinal:number;version:string;label:string;works:Work[];close:()=>void};

export function ImportPreview({url,ordinal,version,label,works,close,saved}:Props) {
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [stale,setStale]=useState(false);
  const requestId=useRef("");
  const confirm=useRef<HTMLDialogElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const [detail,setDetail]=useState<{row:Row;work:Work}>();
  const [results,setResults]=useState<Record<string,Result|null>>({});
  const [filter,select]=useState("");
  const [search,find]=useState("");
  const [activity,pick]=useState("");
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    const endpoint=new URL(url,window.location.origin);
    endpoint.searchParams.set("resource","classroom-submissions");
    void readPreview(endpoint,works,ordinal,version,controller.signal,(id,value)=>setResults(old=>({...old,[id]:value})));
    return ()=>controller.abort();
  },[url,ordinal,version,works,attempt]);
  const done=Object.keys(results).length;
  const failed=works.filter(w=>results[w.id]===null);
  const {columns,totals,visible}=previewGrid(works,results,activity,filter,search);
  const counts=Object.entries(actions).map(([key,name])=>({key,name,count:totals[key as keyof typeof actions]}));
  const groups=[{label:"Prácticos",size:columns.filter(w=>!w.exam).length},{label:"Exámenes",size:columns.filter(w=>w.exam).length}];
  const names={create:"Alta",change:"Cambio",same:"Sin cambios",conflict:"Conflicto",excluded:"Sin asignar"};
  const score=(row:Row)=>row.localExcluded?"Excluido en Notika":row.score??row.observed??states[row.status];
  const complete=done===works.length && !failed.length && works.every(w=>results[w.id]?.snapshot && results[w.id]?.rows.length);
  const total=works.reduce((n,w)=>n+(results[w.id]?.rows.length??0),0);
  async function save(){
    if(!complete || saving || stale) return;
    setSaving(true);setError("");
    try {
      requestId.current ||= crypto.randomUUID();
      const endpoint=new URL(url,window.location.origin);
      endpoint.searchParams.set("resource","classroom-imports");
      const items=works.map(w=>({id:w.id,snapshot:results[w.id]!.snapshot,category:w.code.startsWith("TP")?"practice":"exam",
        number:Number(w.code.slice(2)),reviewedRecipients:!!w.reviewedRecipients}));
      const response=await fetch(endpoint,{method:"POST",cache:"no-store",
        headers:{"Content-Type":"application/json","X-Notika-Client":"web"},
        body:JSON.stringify({ordinal,version,items,confirmed:true,requestId:requestId.current})});
      if(response.status===409){
        setStale(true);setError("La información cambió. Cancela la vista previa, limpia la selección y actualiza los trabajos.");
        return;
      }
      if(!response.ok) throw new Error();
      const result=await response.json();
      saved((result.replayed?"Lote ya guardado":"Importación guardada")+" · "+result.created+" altas · "+result.changed+" cambios · "+
        result.unchanged+" sin cambios · "+result.conflicts+" conflictos · "+result.pending+" pendientes. Sin publicar.");
    } catch {
      setError("No se pudo confirmar el resultado. Reintenta aquí con la misma solicitud para evitar duplicados.");
    } finally {setSaving(false);}
  }
  return <section className={s.card+" "+ui.preview}>
    <div className={s.bar}><div><h2>Vista previa de importación</h2><p>{label} · {ordinal}.º trimestre · Todos los paralelos vinculados</p></div>
      <div className={s.actions}><button disabled={saving} onClick={close}>Cancelar vista previa</button>
        <button className={s.primary} disabled={!complete || saving || stale} onClick={()=>confirm.current?.showModal()}>
          {saving?"Verificando y guardando…":error && !stale?"Reintentar guardado":"Guardar importación"}</button></div></div>
    <p role="status">{done<works.length?"Consultando Classroom…":failed.length?"Lectura incompleta":"Lectura completa"} · {done-failed.length} de {works.length} actividades · {visible.length} estudiantes visibles</p>
    <p>Las actividades asignadas pendientes de entrega y los ceros cuentan como 1. Las entregas sin calificar siguen pendientes. Guardar abarca toda la selección, incluso las celdas ocultas por filtros.</p>
    {error && <p role="alert">{error}</p>}
    <dialog ref={confirm} className={s.dialog} aria-label="Confirmar importación">
      <h2>Guardar en Notika</h2><p>{label} · {ordinal}.º trimestre</p>
      <p>{works.length} actividades · {total} celdas de todos los paralelos, incluidos los resultados ocultos.</p>
      <p>{works.map(w=>w.code).join(" · ")}</p>
      <p>Se crearán las columnas nuevas y se actualizarán los originales válidos. Los ceros y las actividades pendientes de entrega se registrarán con 1. Se conservan los ajustes manuales y las notas publicadas.</p>
      <p>No se publicarán notas, enviarán avisos ni modificarán datos de Classroom.</p>
      <footer><button onClick={()=>confirm.current?.close()}>Volver</button>
        <button className={s.primary} disabled={saving} onClick={()=>{confirm.current?.close();void save();}}>Confirmar guardado</button></footer>
    </dialog>
    {failed.length>0 && <div role="alert">Totales parciales. No se pudo verificar {failed.map(w=>w.code).join(", ")}. Revisa la conexión y actualiza los trabajos si cambió la clase.
      <button onClick={()=>{setResults({});retry(n=>n+1);}}>Reintentar lectura</button></div>}
    <div className={ui.tools}>{counts.map(c=><button key={c.key} aria-pressed={filter===c.key} data-action={c.key}
      onClick={()=>select(filter===c.key?"":c.key)}><i aria-hidden="true" className={ui.dot}/>{c.name} · {c.count}</button>)}</div>
    <div className={ui.tools}>
      <input placeholder="Buscar estudiante" aria-label="Buscar estudiante" value={search} onChange={e=>find(e.target.value)}/>
      <select aria-label="Actividad" value={activity} onChange={e=>pick(e.target.value)}><option value="">Todas las actividades</option>
        {works.map(w=><option key={w.id} value={w.id}>{w.code} · {w.title}</option>)}</select>
      <select aria-label="Filtrar filas" value={filter} onChange={e=>select(e.target.value)}>
        <option value="">Todas las filas</option>{counts.map(c=><option key={c.key} value={c.key}>{c.name}</option>)}
        <option value="pendingGrade">Pendiente de calificación</option><option value="pendingDelivery">Pendiente de entrega</option>
      </select>
    </div>
    {!search.trim() && (!filter || filter==="conflict") && columns.map(w=>!!results[w.id]?.unmatched && <p key={w.id} role="alert">{w.short} · {results[w.id]?.unmatched} registros de Google sin inscripción vinculada. Revisa la correspondencia.</p>)}
    <p>Selecciona una celda para consultar el original y el motivo. Los recuentos corresponden a actividades por estudiante.</p>
    <div className={ui.scroll+" "+ui.matrix}><table aria-label="Notas por estudiante y actividad">
      <colgroup span={1}/>{groups.map(g=>g.size>0 && <colgroup key={g.label} span={g.size}/>)}
      <thead><tr><th rowSpan={2} scope="col">Estudiante</th>
        {groups.map(g=>g.size>0 && <th key={g.label} scope="colgroup" colSpan={g.size}>{g.label}</th>)}</tr>
        <tr>{columns.map(w=><th key={w.id} scope="col" title={w.title} aria-label={w.short+" · "+w.title}>{w.short}<small>/{w.max}</small></th>)}</tr>
      </thead>
      <tbody>{visible.map(({person,cells})=><tr key={person.studentCode}>
        <th scope="row">{person.displayName}<small>{person.parallel} · N.º {person.listNumber}</small></th>
        {columns.map(work=>{
          const row=cells.get(work.id);
          if(!row) return <td key={work.id}>{results[work.id]===null?"Error":!results[work.id]?"…":""}</td>;
          const title=[work.title,names[row.action],states[row.status],row.reason,row.previous!=null && "Original "+row.previous].filter(Boolean).join(" · ");
          return <td key={work.id}><button data-action={row.action} title={title}
            aria-label={work.short+" · "+score(row)+" · "+title}
            onClick={()=>{setDetail({row,work});dialog.current?.showModal();}}>
            <strong>{score(row)}</strong>
            {row.basis && <span>{row.basis==="zero"?"Original 0":"Sin entregar"}</span>}
            {row.action!=="excluded" && <span>{names[row.action]}</span>}
          </button></td>;
        })}
      </tr>)}</tbody></table></div>
    {done===works.length && !visible.length && <p>Sin estudiantes para mostrar con esta selección.</p>}
    <dialog ref={dialog} className={s.dialog} aria-label="Detalle de la nota">
      {detail && <>
        <h2>{detail.work.title}</h2><p>{detail.row.displayName} · {detail.row.parallel}</p>
        <h3>{names[detail.row.action]} · {states[detail.row.status]}</h3>
        <p>Original en Notika · {detail.row.previous??"—"}</p>
        {!detail.row.localExcluded && <p>Classroom · {detail.row.basis==="pendingDelivery"?"Sin entregar":detail.row.observed??score(detail.row)}{detail.row.basis!=="pendingDelivery" && (detail.row.score??detail.row.observed)!=null && " / "+(detail.work.sourceMax??detail.work.max)}</p>}
        {detail.row.basis && <p>Nota propuesta en Notika · 1 / {detail.work.max}</p>}
        {detail.row.reason && <strong>{detail.row.reason}</strong>}
        {!!detail.row.history?.length && <details><summary>Últimas lecturas guardadas</summary>
          {detail.row.history.map((h,i)=><div key={i} className={s.row}>
            <p>{new Date(h.readAt).toLocaleString("es-BO")} · {h.title}</p>
            <strong>{h.delivery==="localExcluded"?"Excluido en Notika":h.score===0?"Original 0":h.score??(h.delivery?states[h.delivery]:"—")}</strong>
            {h.delivery==="pendingDelivery" && <small>Sin entregar</small>}{h.reason && <small>{h.reason}</small>}
          </div>)}
        </details>}
      </>}
      <footer><button onClick={()=>dialog.current?.close()}>Cerrar detalle</button></footer>
    </dialog>
  </section>;
}
