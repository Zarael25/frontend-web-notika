import {useEffect,useRef,useState} from "react";
import {nextDraftCell,commands,displayCell,draftLabel,editableCell,saveCorrections,type SavedBook,type Student,type Activity} from "./savedBook";
import s from "./evaluation.module.css";
import ui from "./submissions.module.css";

type Props={book:SavedBook;rows:Student[];columns:Activity[];admin:boolean;close:()=>void;saved:(n:number)=>void};
const code=(a:Activity)=>a.code.replace(/^TP0*/,"P").replace(/^EX0*/,"E");
export function DraftSheet({book,rows,columns,admin,close,saved}:Props){
  const ref=useRef<HTMLDialogElement>(null);
  const [changes,setChanges]=useState<Record<string,string>>({});
  const [active,select]=useState<[number,number]>();
  const [reason,setReason]=useState("");
  const [review,show]=useState(false);
  const [busy,lock]=useState(false);
  const [error,warn]=useState("");
  const [confirmed,confirmCopy]=useState(false);
  const entries=Object.entries(changes).map(([key,value])=>{
    const [r,c]=key.split(":").map(Number),row=rows[r],a=columns[c],cell=row.cells[c];
    return {key,value,row,a,cell,label:draftLabel(value,cell,a.max,admin)};
  });
  const copied=entries.some(e=>e.value==="copy");
  const invalid=entries.some(e=>e.label===null);
  useEffect(()=>{ref.current?.showModal();ref.current?.querySelector("td input")?.scrollIntoView({block:"nearest"});
    ref.current?.querySelector<HTMLInputElement>("td input")?.focus();},[]);
  useEffect(()=>{
    if(!entries.length)return;
    const warnLeave=(e:BeforeUnloadEvent)=>e.preventDefault();
    window.addEventListener("beforeunload",warnLeave);
    return ()=>window.removeEventListener("beforeunload",warnLeave);
  },[entries.length]);
  function put(key:string,value:string){
    confirmCopy(false);
    setChanges(prev=>{const next={...prev};if(value)next[key]=value;else delete next[key];return next;});
  }
  function cancel(){if(!busy && (!entries.length || window.confirm("¿Descartar las correcciones sin guardar?")))close();}
  async function save(){
    if(busy || !review || !reason.trim() || invalid || (copied && !confirmed))return;
    lock(true);warn("");
    try{
      await saveCorrections(book,reason.trim(),entries.map(({row,a,value})=>({seatId:row.seatId!,assessmentId:a.id,value})),confirmed);
      saved(entries.length);
    }catch(e){warn((e as Error).message);lock(false);}
  }
  const current=active && rows[active[0]],activity=active && columns[active[1]];
  return <dialog ref={ref} className={s.dialog+" "+ui.sheet} aria-label="Editar calificaciones" onCancel={e=>{e.preventDefault();cancel();}}>
    <div className={s.bar}><h2>{review?"Revisar borradores":"Editar calificaciones"} · {entries.length} cambios</h2>
      <button disabled={busy} onClick={cancel}>Cancelar</button></div>
    {!review?<><p>Escribe una nota. Usa las flechas para moverte y Enter para bajar. Borra el contenido para deshacer la edición. El cero se guarda como 1.</p>
      <div className={ui.tools}>
        {active && current && activity && <><strong>{current.displayName} · {code(activity)} / {activity.max}</strong>
        {Object.entries(commands).map(([value,label])=>draftLabel(value,current.cells[active[1]],activity.max,admin) &&
          <button key={value} onClick={()=>{put(active.join(":"),value);ref.current?.querySelector<HTMLInputElement>('[data-cell="'+active.join(":")+'"]')?.focus();}}>{label}</button>)}
        <button onClick={()=>put(active.join(":"),"")}>Deshacer celda</button></>}
      </div>
      <div className={ui.scroll+" "+ui.matrix}><table aria-label="Correcciones por estudiante">
        <thead><tr><th rowSpan={1}>Estudiante</th>{columns.map(a=><th key={a.id} title={a.title}>{code(a)} / {a.max}</th>)}</tr></thead>
        <tbody>{rows.map((row,r)=><tr key={row.studentCode}><th scope="row">{row.displayName}<small>{row.parallel} · N.º {row.listNumber}</small></th>
          {row.cells.map((cell,c)=>{
            const key=r+":"+c,a=columns[c],before=displayCell(cell),value=changes[key],label=value && draftLabel(value,cell,a.max,admin);
            return <td key={a.id} data-selected={active?.join(":")===key}>
              {editableCell(cell,admin)?<><input inputMode="decimal" data-cell={key} aria-label={row.displayName+" "+code(a)}
                placeholder={String(before.score)} value={value && Object.hasOwn(commands,value)?commands[value as keyof typeof commands]:value??""} autoComplete="off" aria-invalid={!!value && !label}
                onChange={e=>put(key,e.target.value.trim())} onFocus={e=>{select([r,c]);e.target.select();}}
                onKeyDown={e=>{
                  const next=nextDraftCell(rows,admin,r,c,e.key,e.shiftKey);
                  if(next===undefined)return;
                  e.preventDefault();
                  if(!next)return;
                  const input=ref.current?.querySelector<HTMLInputElement>('[data-cell="'+next+'"]');
                  input?.focus();input?.select();input?.scrollIntoView({block:"nearest",inline:"nearest"});
                }}/>
                <small>{value?(label??"Fuera de escala"):before.label}</small></>:<small>{before.label} · Solo lectura</small>}
            </td>;
          })}</tr>)}</tbody></table></div>
      {invalid && <p role="alert">Revisa los valores fuera de escala o con formato inválido.</p>}
      {entries.length>500 && <p role="alert">Guarda hasta 500 cambios por lote.</p>}
      <footer><button className={s.primary} disabled={!entries.length || invalid || entries.length>500} onClick={()=>show(true)}>Revisar cambios</button></footer>
    </>:<>
      <p>Se guardarán borradores en Notika. Classroom y las notas publicadas se mantienen intactos.</p>
      <div className={ui.scroll}><table><thead><tr><th>Estudiante</th><th>Actividad</th><th>Anterior</th><th>Propuesta</th></tr></thead>
        <tbody>{entries.map(({row,key,a,cell,label})=><tr key={key}><td>{row.displayName} · {row.parallel}</td><td>{code(a)} · {a.title}</td>
          <td>{displayCell(cell).score}</td><td>{label}</td></tr>)}</tbody></table></div>
      <label>Motivo de las correcciones<input disabled={busy} maxLength={250} value={reason} onChange={e=>setReason(e.target.value)}/></label>
      {copied && <label><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>confirmCopy(e.target.checked)}/> Confirmo los casos de copia marcados con 2 puntos.</label>}
      {error && <p role="alert">{error}</p>}
      <footer><button disabled={busy} onClick={()=>show(false)}>Volver a editar</button>
        <button className={s.primary} disabled={busy || !reason.trim() || (copied && !confirmed)} onClick={save}>{busy?"Guardando…":"Guardar cambios"}</button></footer>
    </>}
  </dialog>;
}
