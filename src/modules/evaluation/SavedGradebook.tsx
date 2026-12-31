import { Comparison } from "./Comparison";
import { DraftSheet } from "./DraftSheet";
import { gradeColumns, averageDetails, versions, filters, matchesCell, tableRows, type Version, type Filter } from "./savedBook";
import { Exclusions } from "./Exclusions";
import { ActivityEditor } from "./ActivityEditor";
import type { ActivityOperation } from "./savedBook";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { classesForCourse } from "../subjects/classes";
import { savedBook, displayCell, type Activity, type Cell, type SavedBook } from "./savedBook";
import { ClassroomWork } from "./ClassroomWork";
import s from "./evaluation.module.css";
import ui from "./submissions.module.css";

type Props={comparison?:boolean;school:string;year:string;course:string;subject:string;ordinal:number;label:string;admin:boolean;activities:boolean;pending:boolean};
const short=(a:Activity)=>a.code.replace(/^TP0*/,"P").replace(/^EX0*/,"E");

export function SavedGradebook(props:Props){
  const {school,year,course,subject,ordinal,admin,activities,comparison}=props;
  const [book,setBook]=useState<SavedBook|null>();
  const [attempt,refresh]=useState(0);
  const [search,find]=useState("");
  const [parallel,pick]=useState("");
  const [filter,setFilter]=useState<Filter>(props.pending?"pending":"all");
  const [version,setVersion]=useState<Version>("summary");
  const [category,setCategory]=useState("");
  const [sheet,openSheet]=useState(false);
  const [assignment,assign]=useState<number>();
  const [editing,edit]=useState<{activity:Activity;operation:ActivityOperation}>();
  const [notice,notify]=useState("");
  const [remote,showRemote]=useState(false);
  const [detail,inspect]=useState<{activity:Activity;name:string;cell:Cell}>();
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const controller=new AbortController();
    async function read(){
      const classes=await classesForCourse(school,year,course);
      const matches=classes.filter(c=>c.subjectActive && c.subjectId===subject);
      if(matches.length!==1) throw new Error();
      if(controller.signal.aborted) return;
      const result=await savedBook(school,year,matches[0].id,subject,ordinal,controller.signal,comparison);
      if(!controller.signal.aborted) setBook(result);
    }
    read().catch(()=>{if(!controller.signal.aborted)setBook(null);});
    return ()=>controller.abort();
  },[school,year,course,subject,ordinal,attempt,comparison]);

  const reload=()=>{setBook(undefined);pick("");inspect(undefined);showRemote(false);refresh(n=>n+1);};
  if(book===undefined) return <p role="status">Consultando el registro guardado en Notika…</p>;
  if(!book) return <div className={s.bar}><p role="alert">No se pudo consultar el registro. Revisa la clase y tus permisos.</p>
    <button onClick={reload}>Reintentar</button></div>;
  if(comparison)return <Comparison book={book} admin={admin} reload={reload}/>;
  const columns=book.activities;
  const {rows:visible,columns:shown}=tableRows(book,search,parallel,activities?"":category,filter);
  const counts={summary:0,original:0,draft:0,published:0};
  for(const row of visible) for(const cell of row.cells){
    if(cell.localExcluded || cell.status==="unassigned") continue;
    if(cell.original!=null) counts.original++;
    if(cell.draft!=null) counts.draft++;
    if(cell.published!=null) counts.published++;
    if(cell.draftResult!=="pendingGrade" && (cell.draft??cell.published??(cell.rejected?null:cell.original))!=null) counts.summary++;
  }
  const layout=gradeColumns(shown);
  const groups=[{title:"Prácticos",size:shown.filter(a=>a.category==="practice").length},
    {title:"Exámenes",size:shown.filter(a=>a.category==="exam").length}];
  const missing=columns.filter((_,i)=>book.students.length && book.students.every(row=>row.cells[i].status==="missing"));
  const legacy=book.students.flatMap(student=>student.cells).filter(c=>c.observed===0 && c.status==="review" && c.original==null).length;
  return <section className={s.card+" "+ui.preview}>
    <div className={s.bar}><div><h2>Registro de Notika</h2>
      <p>{book.students.length} inscritos · {columns.length} actividades · {book.classroomLinked?"Clase vinculada a Classroom":"Sin vínculo de clase"}</p></div>
      {sheet && <DraftSheet admin={admin} book={book} columns={shown} rows={visible} close={()=>openSheet(false)}
        saved={n=>{openSheet(false);notify("Se guardaron "+n+" borradores. Las notas publicadas se mantienen.");setVersion("summary");reload();}}/>}
      <div className={s.actions}>
        {!activities && book.canEdit && !!visible.length && !!shown.length && <button className={s.primary} onClick={()=>openSheet(true)}>Editar calificaciones</button>}
        <button onClick={reload}>Actualizar registro</button>
        {admin && !activities && <Link href="/comparacion">Comparar notas</Link>}
        {admin && <Link href="/importaciones">Importaciones</Link>}</div>
    </div>
    {notice && <p role="status">{notice}</p>}
    {admin && activities && assignment!==undefined && <Exclusions book={book} index={assignment} close={()=>assign(undefined)}
      saved={message=>{assign(undefined);notify(message);reload();}}/>}
    {admin && activities && editing && <ActivityEditor {...editing} book={book} close={()=>edit(undefined)}
      saved={message=>{edit(undefined);notify(message);reload();}}/>}
    <p>{admin && activities?"Los trabajos se crean en Classroom.":!activities && book.canEdit?"Las correcciones se guardan como borradores.":"Solo lectura."} Incluye los paralelos de la misma clase. Actualizar consulta únicamente los datos guardados.</p>
    {admin && legacy>0 && <p className={s.note}>{legacy} ceros de una lectura anterior siguen en revisión. Para aplicar el 1, vuelve a importar la actividad y revisa los valores actuales antes de confirmar.</p>}
    {!columns.length?<p role="status">Sin actividades activas guardadas en este trimestre.
      {admin && book.classroomLinked && " En Importaciones puedes revisar y seleccionar los trabajos de Classroom."}</p>:
      missing.length>0 && <p role="status">Sin notas guardadas para los inscritos actuales · {missing.map(short).join(", ")}</p>}
    {activities?<>
      {columns.map((a,i)=>{
        const rows=book.students.map(student=>student.cells[i]);
        return <div className={s.row} key={a.id}><strong>{short(a)}</strong>
          <div className={s.grow}><h3>{a.title}</h3>
            <p>{a.category==="practice"?"Práctico":"Examen"} · {a.max} puntos · {a.linked?"Classroom vinculado":a.origin==="classroom"?"Otro vínculo de Classroom":"Manual"}</p>
            <small>{rows.filter(r=>!r.localExcluded && (r.original!=null || r.draft!=null || r.published!=null)).length} con nota · {rows.filter(r=>r.status==="review").length} para revisar · {rows.filter(r=>r.status==="unassigned" && !r.localExcluded).length} sin asignar · {rows.filter(r=>r.localExcluded).length} excluidos en Notika</small>
          </div>
          {admin && <button onClick={()=>assign(i)}>Asignación individual</button>}
          {admin && a.origin==="classroom" && <div className={s.actions}>
            <button onClick={()=>edit({activity:a,operation:"edit"})}>Editar</button>
            <button onClick={()=>edit({activity:a,operation:"remove"})}>Retirar</button>
          </div>}
        </div>;
      })}
      {admin && book.archived?.length>0 && <details className={s.delivery}>
        <summary>Actividades archivadas · {book.archived.length}</summary>
        {book.archived.map(a=><div className={s.row} key={a.id}>
          <strong>{short(a)}</strong><span className={s.grow}>{a.title}</span>
          <button onClick={()=>edit({activity:a,operation:"restore"})}>Restaurar</button>
        </div>)}
      </details>}
      {admin && book.classroomLinked && <><button aria-expanded={remote} onClick={()=>showRemote(!remote)}>
        {remote?"Ocultar consulta de Classroom":"Consultar entregas en Classroom"}</button>
        {remote && <ClassroomWork {...props} overview/>}</>}
    </>:!!columns.length && <>
      <div className={ui.tools}>
        <input placeholder="Buscar estudiante" aria-label="Buscar estudiante" value={search} onChange={e=>find(e.target.value)}/>
        <select value={parallel} aria-label="Paralelo de origen" onChange={e=>pick(e.target.value)}>
          <option value="">Todos los paralelos</option>
          {[...new Set(book.students.map(row=>row.parallel))].map(p=><option key={p}>{p}</option>)}
        </select>
        <select aria-label="Categoría" value={category} onChange={e=>setCategory(e.target.value)}>
          <option value="">Todas las categorías</option><option value="practice">Prácticos</option><option value="exam">Exámenes</option>
        </select>
        <select aria-label="Estado de la celda" value={filter} onChange={e=>setFilter(e.target.value as Filter)}>
          {Object.entries(filters).map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select>
      </div>
      <div className={ui.tools} role="group" aria-label="Versión de la nota">
        {Object.entries(versions).map(([key,label])=><button key={key} data-action={key==="draft"?"same":key==="published"?"create":key==="original"?"original":"summary"}
          aria-pressed={version===key} onClick={()=>setVersion(key as Version)}>{label} · {counts[key as Version]}</button>)}
      </div>
      <p>{version==="summary"?"El resumen muestra el borrador, en su ausencia la publicada y después la original.":"Una raya indica que no hay nota aplicable en esta versión."}</p>
      <p>Los promedios usan el trimestre completo de la versión elegida, aunque filtres una categoría.
        El subtotal suma ambos promedios redondeados. Una raya indica que faltan notas para calcularlo.</p>
      {book.averageVisible && <p>Visibilidad para estudiantes · Promedio de prácticos {book.averageVisible.practice?"visible":"oculto"} · Promedio de exámenes {book.averageVisible.exam?"visible":"oculto"} · Subtotal {book.averageVisible.practice && book.averageVisible.exam?"habilitado":"oculto"}</p>}
      <p>{visible.length} de {book.students.length} inscritos · Los totales cuentan las notas de las filas visibles. Selecciona una celda para ver el detalle.</p>
      {!shown.length && !!columns.length && <p>Sin actividades en esta categoría.</p>}
      {!!shown.length && !!visible.length && <div className={ui.scroll+" "+ui.matrix}><table aria-label="Registro de calificaciones">
        <thead><tr><th rowSpan={2} scope="col">Estudiante</th>{groups.map(g=>g.size>0 &&
          <th key={g.title} colSpan={g.size+1} scope="colgroup">{g.title}</th>)}<th>{versions[version]}</th></tr>
          <tr>{layout.map(col=>typeof col==="number"?
            <th scope="col" key={shown[col].id} title={shown[col].title}>{short(shown[col])}<small>/{shown[col].max}</small></th>:
            <th scope="col" key={col}>{col==="practice"?"Prom. P":"Prom. E"}<small>/{book.limits[col]}</small></th>)}
            <th scope="col">Subtotal<small>/{book.limits.practice+book.limits.exam}</small></th></tr></thead>
        <tbody>{visible.map(student=><tr key={student.studentCode}>
          <th scope="row">{student.displayName}<small>{student.parallel} · N.º {student.listNumber}</small>
            <small>{student.linked?"Vinculado a Classroom":"Sin vínculo de estudiante"}</small></th>
          {layout.map(i=>{
            if(typeof i!=="number")return <Average key={i} student={student} version={version} category={i}/>;
            const a=shown[i],cell=student.cells[i],value=displayCell(cell,version);
            return <td key={a.id} data-muted={!matchesCell(cell,filter)}><button data-action={value.color} title={a.title} onClick={()=>{
              inspect({activity:a,name:student.displayName,cell});dialog.current?.showModal();
            }}><strong>{value.score}</strong><span>{value.label}{value.source && " · "+value.source}</span></button></td>;
          })}
          <Average category="subtotal" student={student} version={version}/>
        </tr>)}</tbody></table></div>}
      {!visible.length && !!shown.length && <p>{book.students.length?"Sin coincidencias para estos filtros.":"Esta clase no tiene inscripciones vigentes."}</p>}
      <dialog className={s.dialog} ref={dialog} aria-label="Detalle del registro">
        {detail && <><h2>{short(detail.activity)} · {detail.activity.title}</h2><p>{detail.name}</p>
          <h3>{displayCell(detail.cell).label} · Máximo {detail.activity.max}</h3>
          {detail.cell.localExcluded && <p>Exclusión local. Las notas anteriores se conservan y la actividad queda fuera del cálculo y de los pendientes.</p>}
          {detail.cell.readAt && <p>Última lectura · {new Date(detail.cell.readAt).toLocaleString("es-BO")}</p>}
          {detail.cell.observed!=null && <p>Valor recibido de Classroom · {detail.cell.observed}</p>}
          <p>Original en Notika · {detail.cell.original??"—"}</p>
          <p>Borrador {detail.cell.source==="manual"?"manual":detail.cell.source==="classroom"?"de Classroom":""} · {detail.cell.draft??"—"}</p>
          <p>Publicada · {detail.cell.published??"—"}</p>
          {!!detail.cell.history?.length && <><h3>Correcciones manuales</h3>
            {detail.cell.history.map((h,i)=><p key={i}>{new Date(h.date).toLocaleString("es-BO")} · {h.role==="owner"?"Administrador":"Asistente"} · {h.previous??"—"} → {h.score??"Por calificar"}
              {h.result==="copied"?" · Copia":h.result==="notSubmitted"?" · No entregó":""} · {h.reason}</p>)}</>}
          {detail.cell.reason && <strong>{detail.cell.reason}</strong>}
        </>}
        <footer><button onClick={()=>dialog.current?.close()}>Cerrar detalle</button></footer>
      </dialog>
    </>}
  </section>;
}

function Average({student,version,category}:{student:SavedBook["students"][number];version:Version;category:Activity["category"]|"subtotal"}){
  const control=student.controls?.[version];
  if(!control)return <td>Cálculo no disponible</td>;
  if(category==="subtotal")return <td className={ui.average} data-provisional={!!control.subtotal?.provisional}>
    <strong>{control.subtotal?.points??"—"}</strong>
    {control.subtotal?.provisional && <small>Provisional</small>}
  </td>;
  const value=control[category];
  return <td className={ui.average} data-provisional={value.provisional}>
    <strong>{value.average??"—"}</strong>
    {value.provisional && <small>Provisional</small>}
    <details><summary>{value.counted} {value.counted===1?"nota":"notas"}</summary>{averageDetails(value)}</details>
  </td>;
}
