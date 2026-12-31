import {SyncPreview} from "./SyncPreview";
import {SheetHeaders} from "./SheetHeaders";
import {SheetCodes} from "./SheetCodes";
import {useEffect,useState} from "react";
import {classesForCourse} from "../subjects/classes";
import s from "./evaluation.module.css";
import ui from "./submissions.module.css";

type Props={reviewOnly?:boolean;school:string;year:string;course:string;subject:string;ordinal:number};
type Link={courseId:string;tabId:number;tabTitle:string};
type State={classId:string;classRevision:number;revision:number;fileId?:string;name?:string;links:Link[];
  courses:{id:string;grade:number;section:string;shift:string;level:string}[];
  batch?:{name:string;stamp:string;rows:{course:string;subject:string;title:string;status:string}[]};
  preview?:{name:string;fileId:string;options:{courseId:string;tabs:{tabId:number;title:string;issue:string}[]}[]}};
const errors:Record<string,string>={
  linked:"Ya vinculado",pending:"Pendiente de vincular",unmatched:"Sin clase activa compatible",
  missing:"Sin pestaña",review:"Revisar vínculo existente",ambiguous:"Coincidencia ambigua",
  stale:"La configuración cambió. Actualiza los vínculos.",
  occupied:"Ya asignada a otra clase",term:"Trimestre incorrecto",header:"El curso del encabezado no coincide",
  template:"Revisar B3 (SIGLA), C3 (Nombre), G3 (Saber), M3 (Hacer) y promedios L4/T4",subject:"Otra materia",invalidTab:"Revisa los destinos y vuelve a validar.",
  sharedFile:"Otras clases usan el archivo de este trimestre. Se conserva el vínculo actual.",
  usedFile:"Este archivo ya pertenece a otro trimestre o institución.",invalidFile:"Pega el enlace de un archivo de Google Sheets."
};
const link=(id:string)=>"https://docs.google.com/spreadsheets/d/"+id+"/edit";

export function SheetDestinations({reviewOnly,school,year,course,subject,ordinal}:Props){
  const [data,set]=useState<State>();
  const [busy,lock]=useState(true);
  const [message,notify]=useState("");
  const [url,type]=useState("");
  const [selected,choose]=useState<Record<string,string>>({});
  const [attempt,refresh]=useState(0);
  const endpoint="/api/institutions?"+new URLSearchParams({resource:"sheet",id:school,year,ordinal:String(ordinal)});
  useEffect(()=>{
    const controller=new AbortController();
    async function load(){
      const matches=(await classesForCourse(school,year,course)).filter(c=>c.subjectActive && c.subjectId===subject);
      if(matches.length!==1)throw new Error();
      const classId=matches[0].id;
      const res=await fetch(endpoint+"&classId="+classId,{signal:controller.signal,cache:"no-store"});
      if(!res.ok)throw new Error();
      const value=await res.json();
      if(value.classId!==classId || value.institutionId!==school || value.academicYear!==Number(year) || value.ordinal!==ordinal)throw new Error();
      if(!controller.signal.aborted){set(value);type(value.fileId?link(value.fileId):"");lock(false);}
    }
    load().catch(()=>{if(!controller.signal.aborted){notify("No se pudieron consultar los destinos de la clase.");lock(false);}});
    return ()=>controller.abort();
  },[attempt,course,endpoint,ordinal,school,subject,year]);
  async function submit(confirmed:boolean,all=false){
    if(!data || busy)return;
    lock(true);notify("");
    try{
      const choices=confirmed && !all?data.courses.map(c=>({courseId:c.id,tabId:Number(selected[c.id])})):[];
      const res=await fetch(endpoint+"&classId="+data.classId,{method:"POST",cache:"no-store",
        headers:{"Content-Type":"application/json","X-Notika-Client":"web"},
        body:JSON.stringify({all,stamp:all && confirmed?data.batch?.stamp:undefined,url:url.trim(),revision:data.revision,classRevision:data.classRevision,confirmed,choices})});
      const value=await res.json();
      if(!res.ok)throw new Error(errors[value.code]??"Revisa el acceso a Sheets, el archivo y la clase.");
      if(value.classId!==data.classId || value.institutionId!==school || value.academicYear!==Number(year) || value.ordinal!==ordinal)throw new Error();
      const next:State=value;
      set(next);
      if(confirmed){type(link(value.fileId));notify((all?"Se añadieron "+value.added+" vínculos en Notika.":"Vínculos guardados en Notika.")+" La planilla sigue intacta.");}
      else choose(Object.fromEntries((next.preview?.options??[]).map(o=>{
        const available=o.tabs.filter(t=>!t.issue);
        return [o.courseId,available.length===1?String(available[0].tabId):""];
      })));
    }catch(e){set({...data,batch:undefined,preview:undefined});notify(e instanceof Error && !(e instanceof SyntaxError) && e.message?e.message:"No se confirmó el vínculo. Actualiza el registro.");}
    finally{lock(false);}
  }
  const choices=data?.courses.map(c=>selected[c.id])??[];
  const rows=data?.batch?.rows??[];
  const pending=rows.filter(r=>r.status==="pending").length;
  const linked=rows.filter(r=>r.status==="linked").length;
  const valid=choices.length>0 && choices.every(Boolean) && new Set(choices).size===choices.length;
  if(reviewOnly)return <section className={s.card+" "+ui.preview}>
    {busy?<p>Consultando los vínculos del trimestre…</p>:data?.fileId && data.links.length?
      <SyncPreview endpoint={endpoint.replace("resource=sheet","resource=sync-preview")+"&classId="+data.classId}
        classId={data.classId} fileId={data.fileId} ordinal={ordinal} name={data.name??"Google Sheets"}/>:
      <p>{message||"Vincula las pestañas de la clase en Importaciones antes de revisar sus propuestas."}</p>}
  </section>;
  return <section className={s.card+" "+ui.preview}>
    <div className={s.bar}><h2>Google Sheets · Trimestre {ordinal} de {year}</h2>
      <button disabled={busy} onClick={()=>{set(undefined);notify("");lock(true);refresh(n=>n+1);}}>Actualizar vínculos</button></div>
    {data && <>
      <p>{data.fileId?<a href={link(data.fileId)} target="_blank" rel="noreferrer">{data.name} ↗</a>:"Sin archivo vinculado."} El archivo es común a todas las materias del trimestre.</p>
      <div className={ui.tools}>
        <input aria-label="Archivo del trimestre" placeholder="Pega el enlace de Google Sheets" value={url} disabled={busy}
          onChange={e=>{type(e.target.value);set({...data,batch:undefined,preview:undefined});notify("");}}/>
        <button disabled={busy || !url.trim()} onClick={()=>void submit(false)}>Validar pestañas</button>
        <button className={s.primary} disabled={busy || !url.trim()} onClick={()=>void submit(false,true)}>Vincular todos los cursos</button>
      </div>
      {data.batch && <>
        <h3>Todos los cursos · {data.batch.name}</h3>
        <p>{pending} pendientes · {linked} vinculados · {rows.length-pending-linked} sin vincular o por revisar</p>
        <div className={ui.scroll}><table aria-label="Destinos de todas las clases">
          <thead><tr><th>Curso</th><th>Materia</th><th>Pestaña</th><th>Estado</th></tr></thead>
          <tbody>{rows.map((r,i)=><tr key={i} data-action={r.status==="linked"?"same":r.status==="pending"?"create":r.status==="unmatched"?"excluded":"conflict"}>
            <td>{r.course||"—"}</td><td>{r.subject||"—"}</td><td>{r.title||"—"}</td>
            <td style={{whiteSpace:"normal"}}><span className={ui.dot}/> {errors[r.status]??"Revisar"}</td>
          </tr>)}</tbody>
        </table></div>
        <p>Solo se añadirán los pendientes en Notika. Se conservan los vínculos existentes y las celdas de Sheets.</p>
        <div className={ui.tools}>
          <button className={s.primary} disabled={busy || !pending} onClick={()=>void submit(true,true)}>Confirmar vínculos pendientes ({pending})</button>
          <button disabled={busy} onClick={()=>set({...data,batch:undefined})}>Cerrar vista previa</button>
        </div>
      </>}
      {!data.batch && <h3>Clase seleccionada</h3>}
      {data.preview && <p>Revisa el destino de cada paralelo en <strong>{data.preview.name}</strong>. Guardar solo modifica la configuración de Notika.</p>}
      {!data.batch && data.courses.map(c=>{
        const saved=data.links.find(l=>l.courseId===c.id);
        const options=data.preview?.options.find(o=>o.courseId===c.id)?.tabs;
        const label=c.grade+"º "+c.section+" · "+({morning:"Mañana",afternoon:"Tarde",night:"Noche"}[c.shift]??c.shift);
        return <div key={c.id} className={s.row}><strong>{label}</strong>
          <span className={s.grow}>{saved && data.fileId?<a href={link(data.fileId)+"#gid="+saved.tabId} target="_blank" rel="noreferrer">{saved.tabTitle} ↗</a>:"Sin pestaña"}</span>
          {options && <select aria-label={"Destino de "+label} disabled={busy} value={selected[c.id]??""} onChange={e=>choose({...selected,[c.id]:e.target.value})}>
            <option value="">Selecciona una pestaña</option>
            {options.map(o=><option key={o.tabId} value={o.tabId} disabled={!!o.issue}>{o.title}{o.issue?" · "+(errors[o.issue]??"Incompatible"):""}</option>)}
          </select>}
          {options && !options.some(o=>!o.issue) && <span role="alert">Sin destino compatible. {options.map(o=>errors[o.issue]).join(" · ")}</span>}
        </div>;
      })}
      {!busy && !data.preview && !data.batch && data.fileId && url===link(data.fileId) && data.links.length>0 &&
        <><SyncPreview endpoint={endpoint.replace("resource=sheet","resource=sync-preview")+"&classId="+data.classId}
          classId={data.classId} fileId={data.fileId} ordinal={ordinal} name={data.name??"Google Sheets"}/>
        <SheetHeaders endpoint={endpoint.replace("resource=sheet","resource=headers")+"&classId="+data.classId}
          classId={data.classId} fileId={data.fileId} ordinal={ordinal}/>
        <SheetCodes endpoint={endpoint.replace("resource=sheet","resource=codes")+"&classId="+data.classId}
          classId={data.classId} fileId={data.fileId} ordinal={ordinal} name={data.name??"Google Sheets"}/></>}
      {data.preview && <button className={s.primary} disabled={busy || !valid} onClick={()=>void submit(true)}>Confirmar vínculos</button>}
    </>}
    {busy && <p role="status">Consultando destinos…</p>}
    {message && <p role="status">{message}</p>}
  </section>;
}
