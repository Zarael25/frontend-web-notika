import {useEffect,useState} from "react";
import {SyncPreview} from "./SyncPreview";
import s from "./evaluation.module.css";
import ui from "./submissions.module.css";

type Group={id:string;year:number;classId:string;ordinal:number;name:string;fileId:string};
type Summary={pending:number;approved:number;conflicts:number;verifying:number;
  changes:{tab:string;student:string;activity:string;current:number|null;previous:number|null;proposal:number}[]};
type Item=Group & {endpoint:string;summary?:Summary};

export function DailyReview({manual}:{manual:boolean}){
  const [items,set]=useState<Item[]>();
  const [busy,lock]=useState(false);
  const [error,notify]=useState(false);
  const [enabled,status]=useState<boolean>();
  const [attempt,reload]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    const signal=controller.signal;
    let last="";
    async function read(){
      if(!manual){
        const now=new Date();
        const hour=new Intl.DateTimeFormat("en-GB",{hour:"2-digit",hourCycle:"h23",timeZone:"America/La_Paz"}).format(now);
        const day=now.toISOString().slice(0,10);
        if(Number(hour)<20 || last===day || document.hidden)return;
        last=day;
      }
      lock(true);notify(false);set(undefined);
      try{
        const res=await fetch("/api/institutions?resource="+(manual?"trial":"daily")+"-review",{signal,cache:"no-store"});
        if(!res.ok)throw new Error();
        const catalog=await res.json();
        if(signal.aborted || catalog.trial!==manual || !Array.isArray(catalog.groups))throw new Error();
        status(catalog.enabled);
        const result:Item[]=[];
        for(const group of catalog.groups as Group[]){
          const {id,year,classId,ordinal,fileId}=group;
          const endpoint="/api/institutions?resource=sync-preview&id="+id+"&year="+year+"&classId="+classId+"&ordinal="+ordinal;
          try{
            const response=await fetch(endpoint.replace("resource=sync-preview","resource=daily"),{signal,cache:"no-store"});
            if(!response.ok)throw new Error();
            const summary=await response.json();
            if(summary.classId!==classId || summary.ordinal!==ordinal || summary.fileId!==fileId ||
              !Array.isArray(summary.changes) || summary.changes.length!==summary.pending)throw new Error();
            result.push({...group,endpoint,summary});
          }catch{if(signal.aborted)return;result.push({...group,endpoint});}
        }
        if(!signal.aborted)set(result);
      }catch{if(!signal.aborted)notify(true);}
      finally{if(!signal.aborted)lock(false);}
    }
    void read();
    const timer=manual?undefined:setInterval(()=>void read(),30000);
    return ()=>{controller.abort();clearInterval(timer);};
  },[manual,attempt]);
  if(!manual && !items?.length && !error)return null;
  return <section className={s.page+" "+s.card} style={{padding:18,marginBottom:16}} aria-label="Revisión diaria de Luzmin">
    <div className={s.row}><h2>Luzmin · Revisión de las 20:00 de Bolivia</h2>
      <button disabled={busy} onClick={()=>reload(n=>n+1)}>Actualizar</button>
      {!manual && <button onClick={()=>set([])}>Ocultar</button>}</div>
    {manual && <p>Consulta manual · {enabled===undefined?"Comprobando configuración":enabled?"Programación activa":"Programación desactivada"}. Las notas se mantienen hasta que decidas sincronizarlas.</p>}
    {busy && <p role="status">Comparando las clases vinculadas con Classroom y Sheets…</p>}
    {error && <p role="alert">No se pudo cargar la revisión. Comprueba la sesión y vuelve a intentarlo.</p>}
    {manual && items?.length===0 && <p>No hay clases vinculadas en la gestión activa.</p>}
    {items?.map(({summary,name,endpoint,fileId,classId,ordinal})=><div key={endpoint} className={s.page}>
      <h3>{name}</h3>
      {!summary?<p>No se pudo validar esta clase. Revisa la conexión y los vínculos.</p>:<>
        <p>{summary.pending} pendientes · {summary.approved} aprobadas · {summary.conflicts} conflictos · {summary.verifying} por verificar</p>
        {summary.pending>0 && <details><summary>Ver valores anteriores y propuestas</summary>
          <div className={ui.scroll}><table><thead><tr><th>Pestaña</th><th>Estudiante</th><th>Actividad</th><th>Publicada</th><th>Sheets</th><th>Propuesta</th></tr></thead>
          <tbody>{summary.changes.map((c,i)=><tr key={i}><td>{c.tab}</td><td>{c.student}</td><td>{c.activity}</td>
          <td>{c.previous??"—"}</td><td>{c.current??"—"}</td><td>{c.proposal}</td></tr>)}</tbody></table></div></details>}
        <SyncPreview {...{endpoint,fileId,classId,ordinal,name}} onDismiss={()=>reload(n=>n+1)}/>
      </>}
    </div>)}
  </section>;
}
