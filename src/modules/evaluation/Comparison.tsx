import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {readSheets,sheetStates,sheetDifference,type SheetRead,type SheetState,compareCell,comparisons,readComparison,states,type ComparisonRead,type ComparisonState} from "./readPreview";
import {savedBook,type SavedBook} from "./savedBook";
import s from "./evaluation.module.css";
import ui from "./submissions.module.css";

const tones={conflict:"conflict",changed:"change",manual:"same",different:"change",pending:"change",missing:"excluded",same:"create",excluded:"excluded"};
const normalize=(v:string)=>v.normalize("NFD").replace(/\p{M}/gu,"").trim().toLowerCase();
const date=(v:string)=>new Date(v).toLocaleString("es-BO");
const short=(code:string)=>code.replace(/^TP0*/,"P").replace(/^EX0*/,"E");

export function Comparison({book,admin,reload}:{book:SavedBook;admin:boolean;reload:()=>void}){
  const [filter,pick]=useState<ComparisonState|"all"|"attention">("all");
  const [sheetFilter,selectSheet]=useState<SheetState|"all"|"differences">("all");
  const [activity,choose]=useState("");
  const [search,find]=useState("");
  const [parallel,group]=useState("");
  const [live,show]=useState<{results?:Map<string,ComparisonRead>;sheets?:SheetRead;at:string}>();
  const [busy,load]=useState<number>();
  const [error,warn]=useState(false);
  const request=useRef<AbortController|null>(null);
  useEffect(()=>()=>request.current?.abort(),[]);
  const linked=book.activities.filter(a=>a.linked).length;
  async function compare(){
    if(!admin || busy!==undefined)return;
    const controller=new AbortController();
    request.current=controller;
    load(0);warn(false);show(undefined);selectSheet("all");
    try{
      const [classroom,sheets]=await Promise.allSettled([readComparison(book,controller.signal,load),readSheets(book,controller.signal)]);
      if(classroom.status==="rejected" && sheets.status==="rejected")throw new Error();
      const latest=await savedBook(book.institutionId,String(book.academicYear),book.classId,book.subjectId,book.ordinal,controller.signal,true);
      if(latest.revision!==book.revision || latest.activities.length!==book.activities.length ||
        latest.activities.some((a,i)=>a.id!==book.activities[i].id || a.code!==book.activities[i].code) || latest.students.length!==book.students.length ||
        latest.students.some((r,i)=>r.seatId!==book.students[i].seatId || r.studentCode!==book.students[i].studentCode ||
          r.cells.some((c,j)=>c.revision!==book.students[i].cells[j]?.revision ||
            c.publishedRevision!==book.students[i].cells[j]?.publishedRevision || c.draftStatus!==book.students[i].cells[j]?.draftStatus)))throw new Error();
      if(!controller.signal.aborted)show({results:classroom.status==="fulfilled"?classroom.value:undefined,
        sheets:sheets.status==="fulfilled"?sheets.value:undefined,at:new Date().toISOString()});
    }catch{if(!controller.signal.aborted)warn(true);}
    finally{if(!controller.signal.aborted)load(undefined);}
  }
  const counts={conflict:0,changed:0,manual:0,different:0,pending:0,missing:0,same:0,excluded:0};
  const query=normalize(search);
  const rows=book.students.flatMap(student=>{
    if((parallel && student.parallel!==parallel) || !normalize(student.displayName+" "+student.studentCode).includes(query))return [];
    return student.cells.flatMap((cell,i)=>{
      const a=book.activities[i];
      if(activity && a.id!==activity)return [];
      const remote=live?.results?.get(a.id)?.rows.get(student.studentCode);
      const sheet=live?.sheets?.get(student.studentCode)?.get(a.id);
      if(sheetFilter!=="all" && (sheetFilter==="differences"?!sheetDifference(sheet?.status):sheet?.status!==sheetFilter))return [];
      const state=compareCell(cell,remote);
      const matchesAll=state==="same" && (!live || (!!remote && sheet?.status==="same"));
      if(state!=="same" || matchesAll)counts[state]++;
      return [{student,cell,a,remote,state,sheet,matchesAll}];
    });
  });

  const order=Object.keys(counts);
  const attentionStates=new Set(["conflict","changed","manual","different"]);
  const attention=rows.filter(r=>attentionStates.has(r.state) || sheetDifference(r.sheet?.status)).length;
  const visible=rows.filter(r=>filter==="all" || (filter==="attention"?attentionStates.has(r.state) || sheetDifference(r.sheet?.status):filter==="same"?r.matchesAll:r.state===filter))
    .sort((a,b)=>order.indexOf(a.state)-order.indexOf(b.state));
  const unmatched=live?.results && [...live.results.values()].reduce((n,v)=>n+v.unmatched,0);
  return <section className={s.card+" "+ui.preview}>
    <div className={s.bar}><h2>Revisión de discrepancias</h2><div className={s.actions}>
      <button disabled={busy!==undefined} onClick={reload}>Actualizar registro</button>
      {admin && linked>0 && <button className={s.primary} disabled={busy!==undefined} onClick={compare}>
        {busy!==undefined?"Consultando "+busy+" / "+linked:"Comprobar todas las notas"}</button>}
      {admin && <Link href="/importaciones">Importaciones</Link>}
    </div></div>
    <p>Original es la última nota importada de Classroom. {admin && "Sheets se compara con el borrador o, si no existe, con la publicada."} Esta consulta no modifica notas ni envía avisos.</p>
    {error && <p role="alert">No se pudo verificar la comparación completa. Actualiza el registro y revisa los vínculos. Solo se muestran datos guardados.</p>}
    <p role="status">{live?"Consulta del "+date(live.at)+" · Classroom "+(live.results?"consultado":"no disponible")+" · Sheets "+(live.sheets?"consultado":"no disponible"):
      "Datos guardados en Notika · "+linked+" actividades vinculadas en este trimestre"}</p>
    {live && (!live.results || !live.sheets) && <p role="alert">Comparación parcial. Revisa el acceso y los vínculos de {live.results?"Sheets":"Classroom"} en Importaciones.</p>}
    {!!unmatched && <p role="alert">{unmatched} entregas o destinatarios sin correspondencia. Revisa los vínculos en Importaciones.</p>}
    {!book.activities.length?<p>Sin actividades activas guardadas en este trimestre.</p>:<>
      <div className={ui.tools}>
        <input aria-label="Buscar estudiante" placeholder="Buscar estudiante" value={search} onChange={e=>find(e.target.value)}/>
        <select aria-label="Paralelo" value={parallel} onChange={e=>group(e.target.value)}><option value="">Todos los paralelos</option>
          {[...new Set(book.students.map(r=>r.parallel))].map(p=><option key={p}>{p}</option>)}</select>
        <select aria-label="Actividad" value={activity} onChange={e=>choose(e.target.value)}><option value="">Todas las actividades</option>
          {book.activities.map(a=><option key={a.id} value={a.id}>{short(a.code)} · {a.title}</option>)}</select>
        <select aria-label="Estado de la comparación" value={filter} onChange={e=>pick(e.target.value as typeof filter)}>
          <option value="all">Todos los estados ({rows.length})</option><option value="attention">Diferencias y ajustes ({attention})</option>
          {Object.entries(comparisons).map(([key,label])=><option key={key} value={key}>{label} ({counts[key as ComparisonState]})</option>)}
        </select>
        {live?.sheets && <select aria-label="Estado en Sheets" value={sheetFilter} onChange={e=>selectSheet(e.target.value as typeof sheetFilter)}>
          <option value="all">Sheets · Todos</option><option value="differences">Diferencias en Sheets</option>
          {Object.entries(sheetStates).map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select>}
      </div>
      <p>{visible.length} de {rows.length} celdas · {counts.conflict} conflictos · {counts.manual} ajustes manuales · {live?.sheets && <>{rows.filter(r=>sheetDifference(r.sheet?.status)).length} diferencias en Sheets · </>}{live?.results && <>{counts.changed} cambios en Classroom · </>}{counts.pending} pendientes</p>
      {!visible.length?<p>Sin resultados para estos filtros.</p>:<div className={ui.scroll+" "+ui.comparison}><table>
        <thead><tr><th>Estudiante</th><th>Actividad</th>{live && <th>Classroom ahora</th>}<th>Original<small>Notika</small></th><th>Borrador<small>Notika</small></th><th>Publicada<small>Notika</small></th>{live && <th>Sheets ahora</th>}<th>Estado y detalle</th></tr></thead>
        <tbody>{visible.map(({student,cell,a,remote,state,sheet})=>{
          const last=cell.history?.[0];
          return <tr key={student.studentCode+":"+a.id}>
            <th scope="row">{student.displayName}<small>{student.parallel} · N.º {student.listNumber}</small></th>
            <td title={a.title}>{short(a.code)} / {a.max}</td>
            {live && <td>{!live.results?"Sin lectura":remote?.localExcluded?"Excluido":remote?remote.observed??remote.score??"—":"Sin vínculo"}
              {remote && !remote.localExcluded && <small>{states[remote.status]}</small>}</td>}
            <td>{cell.original??"—"}{cell.basis==="zero" && <small>Recibido 0</small>}{cell.basis==="pendingDelivery" && <small>Sin entregar</small>}</td>
            <td>{cell.draft??"—"}<small>{cell.draftResult==="pendingGrade"?"Por calificar":cell.source==="manual"?"Manual":cell.source==="classroom"?"Classroom":""}</small></td>
            <td>{cell.published??"—"}<small>{cell.published==null?"Sin publicar":"Vigente"}</small></td>
            {live && <td data-action={sheet?.status} title={sheet?.detail}>{!sheet?"Sin lectura":sheet.status==="excluded"?"—":sheet.current??"—"}
              {sheet && <small>{sheetStates[sheet.status]}{sheet.address?" · "+sheet.tab+"!"+sheet.address:""}</small>}</td>}
            <td data-action={state==="same" && sheetDifference(sheet?.status)?sheet?.status==="conflict"?"conflict":"change":tones[state]}><details>
              <summary>{cell.localExcluded?"Excluido en Notika":state!=="same"?comparisons[state]:
                sheet && sheetDifference(sheet.status)?sheetStates[sheet.status]:
                live && (!live.results || !sheet || !remote || sheet.status==="excluded")?"Comparación parcial":comparisons[state]}</summary>
              {sheet && <p>Sheets · {sheet.detail}</p>}
              <p>{a.title}</p>
              {remote?.reason && <p>{remote.reason}</p>}
              {cell.reason && <p>{cell.reason}</p>}
              {cell.readAt && <p>Última lectura · {date(cell.readAt)}</p>}
              {cell.observed!=null && <p>Valor recibido · {cell.observed}</p>}
              {cell.draftRevision!=null && <p>Borrador · revisión {cell.draftRevision} · {cell.draftStatus==="failed"?"Falló la sincronización":cell.draftStatus==="approved"?"Aprobado":cell.draftStatus==="syncing"?"En sincronización":"Pendiente de aprobación"}</p>}
              {cell.draftResult==="copied" && <p>Copia confirmada</p>}
              {cell.draftResult==="notSubmitted" && <p>No entregó</p>}
              {last && <p>Último ajuste · {last.role==="owner"?"Administrador":"Asistente"} · {date(last.date)} · {last.previous??"—"} → {last.score??"Por calificar"} · {last.reason}</p>}
              {cell.publishedAt && <p>Publicación · revisión {cell.publishedRevision} · {date(cell.publishedAt)}</p>}
            </details></td>
          </tr>;
        })}</tbody>
      </table></div>}
    </>}
  </section>;
}
