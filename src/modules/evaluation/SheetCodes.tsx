import {useState} from "react";
import ui from "./submissions.module.css";
import s from "./evaluation.module.css";

type Row={tab:string;row:number;name:string;current:string;code:string;status:string;single:boolean;enrolled:boolean};
type Plan={stamp:string;rows:Row[];written:number;classId:string;fileId:string;ordinal:number};
const labels:Record<string,string>={pending:"Por completar",linked:"Vinculado",duplicate:"SIGLA duplicada",
  ambiguous:"Nombre repetido",conflict:"SIGLA diferente",protected:"Fórmula o error",missingName:"Falta nombre",
  missingRow:"Solo en Notika",unmatched:"Sin coincidencia"};
const category=(r:Row)=>["pending","linked"].includes(r.status)?r.status:"review";

export function SheetCodes({endpoint,classId,fileId,ordinal,name}:{endpoint:string;classId:string;fileId:string;ordinal:number;name:string}){
  const [plan,set]=useState<Plan>();
  const [busy,lock]=useState(false);
  const [message,notify]=useState("");
  const [tab,select]=useState("");
  const [filter,show]=useState("");
  const [query,search]=useState("");
  const [confirm,ask]=useState(false);
  async function submit(confirmed:boolean){
    if(busy || (confirmed && (!plan || !confirm)))return;
    lock(true);notify("");ask(false);
    try{
      const res=await fetch(endpoint,{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json","X-Notika-Client":"web"},
        body:JSON.stringify({confirmed,stamp:confirmed?plan?.stamp:undefined})});
      const data=await res.json();
      if(data.code==="staleCodes"){set(undefined);notify("Cambió la lista o la plantilla. Vuelve a revisar las SIGLAS.");return;}
      if(!res.ok || data.classId!==classId || data.fileId!==fileId || data.ordinal!==ordinal || !Array.isArray(data.rows))throw new Error();
      set(data);select("");show("");search("");
      if(confirmed)notify(data.written+" SIGLAS escritas y verificadas en Google Sheets.");
    }catch{
      set(undefined);notify(confirmed?"No se pudo verificar la escritura. Vuelve a consultar las SIGLAS antes de reintentar.":"No se pudieron comparar los datos. Actualiza los vínculos y revisa el acceso a Sheets.");
    }finally{lock(false);}
  }
  const rows=plan?.rows??[];
  const pending=rows.filter(r=>r.status==="pending");
  const tabs=Array.from(new Set(rows.map(r=>r.tab)));
  const visible=rows.filter(r=>(!tab || r.tab===tab) && (!filter || category(r)===filter) &&
    (r.name+" "+r.code+" "+r.current).toLowerCase().includes(query.toLowerCase().trim()));
  const details=tabs.map(t=>t+" ("+pending.filter(r=>r.tab===t).length+")").join(" · ");
  return <section>
    <div className={ui.tools}>
      <button disabled={busy} onClick={()=>void submit(false)}>Revisar SIGLAS</button>
      {plan && <button disabled={busy} onClick={()=>{set(undefined);ask(false);notify("");}}>Cerrar revisión</button>}
    </div>
    {busy && <p role="status">Comprobando SIGLAS en Sheets…</p>}
    {message && <p role="status">{message}</p>}
    {plan && <>
      <h3>SIGLA · {name}</h3>
      <p>Se incluyen todos los matriculados de cada paralelo, incluso los de otras especialidades. Las notas quedan intactas.</p>
      <p>{pending.length} por completar · {rows.filter(r=>r.status==="linked").length} vinculados · {rows.filter(r=>category(r)==="review").length} registros por revisar</p>
      <div className={ui.tools}>
        <select aria-label="Pestaña de SIGLA" value={tab} onChange={e=>select(e.target.value)}>
          <option value="">Todas las pestañas</option>{tabs.map(t=><option key={t}>{t}</option>)}
        </select>
        <select aria-label="Estado de SIGLA" value={filter} onChange={e=>show(e.target.value)}>
          <option value="">Todos los estados</option><option value="review">Por revisar</option>
          <option value="pending">Por completar</option><option value="linked">Vinculados</option>
        </select>
        <input aria-label="Buscar por nombre o SIGLA" placeholder="Buscar por nombre o SIGLA" value={query} onChange={e=>search(e.target.value)}/>
      </div>
      <div className={ui.scroll}><table aria-label="Correspondencia de SIGLAS">
        <thead><tr><th>Pestaña</th><th>Fila</th><th>Apellidos y nombres</th><th>SIGLA actual</th><th>Notika</th><th>Estado</th></tr></thead>
        <tbody>{visible.map(r=><tr key={r.tab+":"+r.row+":"+r.code} data-action={r.status==="linked"?"same":r.status==="pending"?"create":"conflict"}>
          <td>{r.tab}</td><td>{r.row||"—"}</td><td>{r.name||"—"}{r.single && <small>Apellido único</small>}</td>
          <td>{r.current||"—"}</td><td>{r.code||"—"}</td><td><span className={ui.dot}/> {labels[r.status]??"Revisar"}</td>
        </tr>)}</tbody>
      </table></div>
      {!!pending.length && <><p>Se completará la columna B en {details}. Los filtros solo cambian la vista.</p>
        {confirm && <p>¿Escribir las {pending.length} SIGLAS en Google Sheets? Evita editar u ordenar las pestañas durante la escritura.</p>}
        <div className={ui.tools}>
          {confirm?<><button disabled={busy} onClick={()=>ask(false)}>Cancelar</button>
            <button className={s.primary} disabled={busy} onClick={()=>void submit(true)}>Confirmar escritura de {pending.length} SIGLAS</button></>:
            <button disabled={busy} onClick={()=>ask(true)}>Completar {pending.length} SIGLAS</button>}
        </div></>}
    </>}
  </section>;
}
