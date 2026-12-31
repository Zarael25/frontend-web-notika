import {useState} from "react";
import ui from "./submissions.module.css";
import s from "./evaluation.module.css";

type Row={tab:string;column:string;code:string;source:string;title:string;date:string;currentDate:string;currentTitle:string;status:string};
type Plan={stamp:string;rows:Row[];pending:number;written:number};
const labels:Record<string,string>={same:"Sin cambios",pending:"Por completar",capacity:"Fuera de las columnas disponibles",
  conflict:"Revisar valor, fórmula o formato de fecha",source:"Revisar actividad y tema en Classroom",
  template:"Plantilla incompatible",ambiguous:"Columna duplicada o combinada"};

export function SheetHeaders({endpoint,classId,ordinal,fileId}:{endpoint:string;classId:string;ordinal:number;fileId:string}){
  const [plan,set]=useState<Plan>();
  const [busy,lock]=useState(false);
  const [message,notify]=useState("");
  const [confirm,ask]=useState(false);
  async function submit(confirmed:boolean){
    if(busy || (confirmed && (!confirm || !plan?.pending)))return;
    lock(true);ask(false);notify("");
    try{
      const res=await fetch(endpoint,{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json","X-Notika-Client":"web"},
        body:JSON.stringify({confirmed,stamp:confirmed?plan?.stamp:undefined})});
      const data=await res.json();
      if(!res.ok){
        const errors:Record<string,string>={unlinked:"Revisa los vínculos con Classroom y Sheets.",stale:"La propuesta cambió. Vuelve a revisar las fechas y títulos.",
          template:"Comprueba las pestañas vinculadas y sus encabezados."};
        if(errors[data.code]){set(undefined);notify(errors[data.code]);return;}
        throw new Error();
      }
      if(data.classId!==classId || data.fileId!==fileId || data.ordinal!==ordinal || !Array.isArray(data.rows))throw new Error();
      set(data);
      if(confirmed)notify(data.written+" celdas escritas y verificadas en Google Sheets.");
    }catch{
      set(undefined);notify(confirmed?"No se pudo verificar el resultado. Consulta los encabezados antes de reintentar.":"No se pudieron comparar Classroom y Sheets. Comprueba ambos accesos.");
    }finally{lock(false);}
  }
  return <section>
    <div className={ui.tools}>
      <button disabled={busy} onClick={()=>void submit(false)}>Revisar fechas y títulos</button>
      {plan && <button disabled={busy} onClick={()=>{set(undefined);ask(false);notify("");}}>Cerrar encabezados</button>}
    </div>
    {busy && <p role="status">Comprobando actividades y encabezados…</p>}
    {message && <p role="status">{message}</p>}
    {plan && <><h3>Actividades del trimestre · {ordinal}</h3>
      <p>Fila 4 · Fecha límite local de Classroom. Fila 5 · Número de Notika y título breve.</p>
      {!plan.rows.length?<p>Sin actividades activas para este trimestre.</p>:<>
        <p>{plan.pending} celdas por completar · {plan.rows.filter(r=>!["pending","same"].includes(r.status)).length} actividades por revisar entre las pestañas</p>
        <div className={ui.scroll}><table aria-label="Fechas y títulos por pestaña">
          <thead><tr><th>Pestaña</th><th>Actividad</th><th>Fecha límite</th><th>Título breve</th><th>Estado</th></tr></thead>
          <tbody>{plan.rows.map((r,i)=><tr key={i} data-action={r.status==="pending"?"create":r.status==="same"?"same":"conflict"}>
            <td>{r.tab}</td><td>{r.code}<small>{r.source}</small></td>
            <td>{r.column && r.column+"4 · "}{r.date?r.date.split("-").reverse().join("/"):"Sin fecha. Se conserva la celda."}
              <small>Actual · {r.currentDate||"—"}</small></td>
            <td>{r.column && r.column+"5 · "}{r.title||"—"}<small>Actual · {r.currentTitle||"—"}</small></td>
            <td style={{whiteSpace:"normal"}}><span className={ui.dot}/> {labels[r.status]??"Revisar"}</td>
          </tr>)}</tbody>
        </table></div>
        {plan.pending>0 && <>
          {confirm && <p>Se completarán únicamente las celdas vacías indicadas en las pestañas vinculadas. Evita editar la hoja durante el guardado.</p>}
          <div className={ui.tools}>{confirm?<><button disabled={busy} onClick={()=>ask(false)}>Cancelar</button>
            <button className={s.primary} disabled={busy} onClick={()=>void submit(true)}>Confirmar escritura de {plan.pending} celdas</button></>:
            <button disabled={busy} onClick={()=>ask(true)}>Completar fechas y títulos</button>}</div>
        </>}
      </>}
    </>}
  </section>;
}
