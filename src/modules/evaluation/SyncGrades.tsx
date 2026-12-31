import {useRef,useState} from "react";
import s from "./evaluation.module.css";
import ui from "./submissions.module.css";

type Row={key:string;student:string;tab:string;cell:string;activity:string;current:number|string|null;score:number;revision:number};
type Props={pending:string[];name:string;endpoint:string;rows:Row[];refresh:(message:string)=>void};

export function SyncGrades({pending,name,endpoint,rows,refresh}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const password=useRef<HTMLInputElement>(null);
  const [busy,lock]=useState(false);
  const [warning,notify]=useState("");
  const [selected,choose]=useState<string[]>([]);
  const batch=rows.filter(r=>selected.includes(r.key));
  function close(){
    if(password.current)password.current.value="";
    dialog.current?.close();choose([]);notify("");
  }
  async function verify(keys:string[],prefix=""){
    lock(true);
    try{
      const res=await fetch(endpoint.replace("resource=sync","resource=verify"),{method:"POST",cache:"no-store",
        headers:{"Content-Type":"application/json","X-Notika-Client":"web"},body:JSON.stringify({confirmed:true,keys})});
      if(!res.ok)throw new Error();
      const data=await res.json();
      refresh(prefix+"Publicadas "+data.published+" · Para volver a enviar "+data.retry+" · Requieren revisión "+data.review+
        " · Sin confirmar "+data.unresolved+". Las demás conservan su publicación anterior.");
    }catch{
      refresh(prefix+"No se pudo confirmar la publicación. Vuelve a verificar sin reenviar las notas.");
    }finally{lock(false);}
  }
  async function send(){
    const field=password.current;
    if(!field?.value || busy || !batch.length || batch.length>1000)return;
    const body=JSON.stringify({keys:batch.map(r=>r.key),password:field.value,confirmed:true});
    field.value="";lock(true);notify("");
    try{
      const res=await fetch(endpoint,{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json","X-Notika-Client":"web"},body});
      if(res.status===401 || res.status===429){
        notify(res.status===401?"Revisa tu contraseña y comprueba que la sesión siga activa.":"Demasiados intentos. Espera un minuto.");return;
      }
      const data=await res.json();
      if(data.code==="staleSync"){
        close();refresh("Se detuvo el lote antes del envío. Revisa los destinos y las aprobaciones actualizadas.");return;
      }
      if(!res.ok || data.awaitingVerification!==batch.length || data.written+data.unchanged!==batch.length)throw new Error();
      close();await verify(batch.map(r=>r.key),"Enviadas "+data.written+" · Ya coincidían "+data.unchanged+". ");
    }catch{
      close();refresh("No se pudo confirmar el resultado. Comprueba el estado de las notas en Sheets antes de volver a intentarlo.");
    }finally{lock(false);}
  }
  return <>
    <button className={s.primary} disabled={busy || !rows.length} onClick={()=>{choose(rows.map(r=>r.key));dialog.current?.showModal();}}>
      Sincronizar ahora ({rows.length})
    </button>
    {pending.length>0 && <button disabled={busy} onClick={()=>void verify(pending.slice(0,1000))}>
      {busy?"Verificando…":"Volver a verificar y publicar ("+Math.min(pending.length,1000)+")"}
    </button>}
    {!rows.length && <small>Sin notas aprobadas para enviar en esta vista.</small>}
    <dialog ref={dialog} className={s.dialog+" "+ui.panel} onCancel={e=>{e.preventDefault();if(!busy)close();}}
      onClose={e=>e.stopPropagation()} aria-label="Confirmar envío a Google Sheets">
      <h3>Sincronizar ahora · {name}</h3>
      <p>Revisa las aprobadas de los filtros actuales. Se completarán o actualizarán solo las seleccionadas. Se publicarán las notas verificadas para los estudiantes, sin enviar avisos.</p>
      <div className={ui.tools}>
        <button disabled={busy} onClick={()=>choose(rows.map(r=>r.key))}>Marcar todas</button>
        <button disabled={busy} onClick={()=>choose([])}>Desmarcar todas</button>
      </div>
      <div className={ui.scroll}><table aria-label="Lote aprobado">
        <thead><tr><th>Enviar</th><th>Estudiante</th><th>Destino</th><th>Actividad</th><th>Sheets</th><th>Aprobada</th><th>Revisión</th></tr></thead>
        <tbody>{rows.map(r=><tr key={r.key}><td><input type="checkbox" disabled={busy} aria-label={"Enviar "+r.tab+" "+r.cell}
          checked={selected.includes(r.key)} onChange={e=>choose(e.target.checked?[...selected,r.key]:selected.filter(k=>k!==r.key))}/></td>
          <td>{r.student}</td><td>{r.tab} · {r.cell}</td><td>{r.activity}</td><td>{r.current??"—"}</td><td>{r.score}</td><td>{r.revision}</td></tr>)}</tbody>
      </table></div>
      <p>{batch.length} seleccionadas · {batch.filter(r=>r.current===r.score).length} ya coinciden y se conservarán. Evita editar u ordenar Sheets durante el envío.</p>
      {batch.length>1000 && <p role="alert">Reduce la selección a 1000 notas por envío.</p>}
      <form onSubmit={e=>{e.preventDefault();void send();}}>
        <label>Contraseña de administrador de Notika
          <input ref={password} type="password" autoComplete="current-password" required maxLength={512} disabled={busy}/>
        </label>
        {warning && <p role="alert">{warning}</p>}
        <footer><button type="button" disabled={busy} onClick={close}>Cancelar</button>
          <button type="submit" className={s.primary} disabled={busy || !batch.length || batch.length>1000}>
            {busy?"Validando y enviando…":"Enviar, verificar y publicar"}</button></footer>
      </form>
    </dialog>
  </>;
}
