import { ImportHistory } from "./ImportHistory";
import { ImportPreview } from "./ImportPreview";
import { Submissions } from "./Submissions";
import { useEffect, useState } from "react";
import Link from "next/link";
import { classesForCourse } from "../subjects/classes";
import s from "./evaluation.module.css";

type Work = {sourceMax:number;id:string; title:string; ordinal:number; topic:string; max:number; recipients:number|null; issue:string; code:string; due:string};
type View = {rows:Work[]; topics:{name:string;ordinal:number}[]; version:string; taken:string[][];
  limits:{practice:number;exam:number}};
type Choice = {category:""|"practice"|"exam"; number:string; reviewedRecipients:boolean};
type Props = {label:string;school:string; year:string; course:string; subject:string; ordinal:number; overview?:boolean};
const blank:Choice={category:"",number:"",reviewedRecipients:false};
const code=(value:Choice)=>(value.category==="practice"?"TP":"EX")+Number(value.number);

export function ClassroomWork({label,school,year,course,subject,ordinal,overview}:Props) {
  const [preview,showPreview]=useState<Work[]>();
  const [workId,inspect]=useState("");
  const [view,setView]=useState<View>();
  const [url,setUrl]=useState("");
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  const [attempt,reload]=useState(0);
  const [chosen,choose]=useState<Record<string,Choice>>({});
  const [review,setReview]=useState(false);
  useEffect(()=>{
    let live=true;
    async function read() {
      const classes=await classesForCourse(school,year,course);
      const matches=classes.filter(c=>c.subjectId===subject && c.subjectActive);
      if (matches.length!==1) throw new Error("Selecciona una materia con una clase activa.");
      const endpoint="/api/institutions?"+new URLSearchParams({resource:"classroom-work",id:school,year,classId:matches[0].id});
      const res=await fetch(endpoint,{cache:"no-store"});
      if (!res.ok) throw new Error(res.status===409 ? "Revisa el acceso docente, el curso vinculado y los máximos de la gestión." : "No se pudo leer la lista completa de Classroom.");
      const data=await res.json();
      if (data.unlinked) throw new Error("Esta clase todavía no tiene un curso vinculado.");
      if (live) {setView(data);setUrl(endpoint);}
    }
    read().catch(e=>{if (live) setError(e.message);});
    return ()=>{live=false;};
  },[school,year,course,subject,attempt]);
  function refresh() {
    setReview(false);setError("");choose({});setView(undefined);reload(n=>n+1);
  }
  if (error) return <div className={s.bar}><p role="alert">{error}</p>
    <div className={s.actions}><Link href="/materias">Revisar clase</Link><button onClick={refresh}>Actualizar</button></div></div>;
  if (!view) return <p role="status">{notice} Consultando temas y trabajos de Classroom…</p>;
  const current=view.rows.filter(r=>r.ordinal===ordinal);
  const topics=view.topics.filter(t=>t.ordinal===ordinal);
  const unresolved=view.rows.filter(r=>!r.ordinal);
  const selected=current.filter(r=>chosen[r.id]);
  const fresh=selected.filter(r=>!r.code);
  const registered=current.filter(r=>r.code);
  const details=workId && <Submissions key={workId} url={url} workId={workId} ordinal={ordinal} version={view.version} close={()=>inspect("")}/>;
  const grades=(r:Work)=>!r.issue && <button onClick={()=>inspect(r.id)}>Ver entregas y notas</button>;
  if (overview) return <div className={s.card}>
    {details}
    <div className={s.row}><strong className={s.grow}>Registradas desde Classroom · {registered.length}</strong>
      <Link href="/importaciones">Elegir trabajos</Link></div>
    {registered.map(r=><div key={r.id} className={s.row}><strong>{r.code}</strong><span className={s.grow}>{r.title}</span>{r.issue || r.max+" pts"}{grades(r)}</div>)}
  </div>;
  function change(row:Work, patch:Partial<Choice>) {
    choose({...chosen,[row.id]:{...(chosen[row.id]??blank),...patch}});
  }
  function problem(row:Work) {
    const value=chosen[row.id];
    if (!value) return "";
    if (row.recipients!==null && !value.reviewedRecipients) return "Revisa la asignación individual.";
    if (row.code) return "";
    if (!value.category) return "Elige una categoría.";
    if (view!.limits[value.category]!==row.max) return "La escala no coincide con la categoría.";
    if (!Number.isSafeInteger(Number(value.number)) || Number(value.number)<1) return "Usa un número entero positivo.";
    if (view!.taken[ordinal-1].includes(code(value)) || fresh.some(r=>r.id!==row.id && code(chosen[r.id])===code(value)))
      return "Ese número ya está en uso para esta categoría.";

    return "";
  }
  const valid=selected.length>0 && selected.length<=500 && !selected.some(problem);
  async function save() {
    if (!view || !valid || busy || !review) return;
    setBusy(true);setNotice("");
    try {
      const res=await fetch(url,{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json","X-Notika-Client":"web"},
        body:JSON.stringify({ordinal,version:view.version,confirmed:true,items:fresh.map(({id})=>({
          id,...chosen[id],number:Number(chosen[id].number)
        }))})});
      if (!res.ok) throw new Error(res.status===409?"La clase, los trabajos o la numeración cambiaron. Actualiza y revisa la selección.":"No se pudo confirmar el registro. Actualiza para comprobarlo.");
      const result=await res.json();
      setNotice("Actividades registradas en Notika · "+result.created);refresh();
    } catch(e) {setError(e instanceof Error?e.message:"Vuelve a consultar el curso.");}
    finally {setBusy(false);}
  }
  if (preview) return <ImportPreview url={url} ordinal={ordinal} version={view.version} label={label} works={preview} saved={message=>{showPreview(undefined);setNotice(message);refresh();}} close={()=>showPreview(undefined)}/>;
  return <>
    {details}
    <div className={s.bar}>
      <div><h2>{review?"Revisar actividades":topics.map(t=>t.name).join(" / ") || "Sin tema para este trimestre"} · {review?fresh.length:current.length}</h2>
        <p>Prácticos sobre {view.limits.practice} · Exámenes sobre {view.limits.exam} · {registered.length} registradas</p></div>
      {!review && <button onClick={()=>{setNotice("");refresh();}} disabled={!!selected.length}>Actualizar trabajos</button>}
    </div>
    {!review && <ImportHistory url={url} ordinal={ordinal}/>}
    {notice && <p role="status">{notice}</p>}
    <p className={s.note}>Los trabajos corresponden a toda la clase vinculada, incluidos sus otros paralelos. La vista previa permite revisar notas sin guardar. El registro de actividades solo crea las columnas nuevas.</p>
    {!current.length && <p>No hay trabajos publicados en este trimestre. Revisa el selector de trimestre o los temas de Classroom.</p>}
    <div className={s.card}>
      {(review?fresh:current).map(r=>{
        const value=chosen[r.id];
        return <div className={s.row} key={r.id}>
          {!review && !r.issue && <input type="checkbox" aria-label={"Seleccionar "+r.title} checked={!!value}
            onChange={e=>{const next={...chosen};if(e.target.checked) next[r.id]=blank;else delete next[r.id];choose(next);}}/>}
          <div className={s.grow}>
            <h3>{r.title}</h3>
            <p>{r.max?r.max+" pts":"Sin escala"}{r.sourceMax!==r.max && " en Notika · "+r.sourceMax+" pts en Classroom"} · {r.recipients===null?"Toda la clase":r.recipients+" destinatarios"}{r.due && " · Entrega "+r.due}</p>
            {r.issue && <p role="alert">{r.issue}</p>}
            {value && !review && r.recipients!==null && <label><input type="checkbox" checked={value.reviewedRecipients}
              onChange={e=>change(r,{reviewedRecipients:e.target.checked})}/> Revisé que solo corresponde a estos destinatarios</label>}
            {value && !review && <p>{problem(r)}</p>}
          </div>
          {!review && grades(r)}
          {r.code && <span className={s.badge} data-state={r.issue?"error":"ok"}>{r.code} · Registrada</span>}
          {value && !r.code && (review ? <strong>{value.category==="practice"?"Práctico":"Examen"} {value.number}</strong> :
            <div className={s.actions}>
              <select aria-label={"Categoría de "+r.title} value={value.category}
                onChange={e=>change(r,{category:e.target.value as Choice["category"]})}>
                <option value="">Elegir categoría</option>
                <option disabled={view.limits.practice!==r.max} value="practice">Práctico</option>
                <option disabled={view.limits.exam!==r.max} value="exam">Examen</option>
              </select>
              <label className={s.search}>N.º <input aria-label={"Número de "+r.title} type="number" min={1} step={1}
                style={{width:90}} value={value.number} onChange={e=>change(r,{number:e.target.value})}/></label>
            </div>)}
        </div>;
      })}
    </div>
    {!review && unresolved.length>0 && <details><summary>Sin trimestre reconocido · {unresolved.length}</summary>
      {unresolved.map(r=><p key={r.id}>{r.title} · {r.topic}</p>)}</details>}
    <div className={s.actions}>
      {review ? <button disabled={busy} onClick={()=>setReview(false)}>Volver</button> :
        <button disabled={!selected.length} onClick={()=>choose({})}>Limpiar selección</button>}
      {!review && <button className={s.primary} disabled={!valid || busy} onClick={()=>showPreview(selected.map(r=>({...r,reviewedRecipients:chosen[r.id].reviewedRecipients,
        code:r.code || code(chosen[r.id]).slice(0,2)+String(Number(chosen[r.id].number)).padStart(2,"0")})))}>Vista previa de importación ({selected.length})</button>}
      {fresh.length>0 && <button disabled={!valid || busy} onClick={()=>review?void save():setReview(true)}>
        {busy?"Guardando…":review?"Confirmar registro":"Revisar registro de actividades"} ({fresh.length})</button>}
    </div>
  </>;
}
