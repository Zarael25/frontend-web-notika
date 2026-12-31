import { useEffect, useRef, useState } from "react";
import { displayCell, updateExclusions, type SavedBook } from "./savedBook";
import s from "./evaluation.module.css";
import ui from "./submissions.module.css";

type Props={book:SavedBook;index:number;close:()=>void;saved:(message:string)=>void};

export function Exclusions({book,index,close,saved}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const [changes,setChanges]=useState(new Set<string>());
  const [search,find]=useState("");
  const [parallel,pick]=useState("");
  const [only,filter]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [review,confirm]=useState(false);
  useEffect(()=>{dialog.current?.showModal();},[]);
  const activity=book.activities[index];
  const rows=book.students.map(student=>{
    const cell=student.cells[index];
    const excluded=!!cell.localExcluded;
    const changed=changes.has(student.studentCode);
    return {student,cell,changed,checked:changed?!excluded:excluded};
  });
  const normalize=(v:string)=>v.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim();
  const visible=rows.filter(r=>review?r.changed:(!parallel || r.student.parallel===parallel) &&
    (!only || r.checked) && normalize(r.student.displayName+" "+r.student.studentCode).includes(normalize(search)));
  const exclude=rows.filter(r=>r.changed && r.checked).map(r=>r.student.seatId!);
  const restore=rows.filter(r=>r.changed && !r.checked).map(r=>r.student.seatId!);
  async function save(){
    if(!review || busy || !changes.size) return;
    setBusy(true);
    try {
      await updateExclusions(book,activity.id,exclude,restore);
      saved("Asignación actualizada · "+exclude.length+" exclusiones nuevas · "+restore.length+" exclusiones retiradas");
    } catch {
      setError("No se pudo confirmar el cambio. Cierra esta ventana y actualiza el registro antes de reintentar.");
      setBusy(false);
    }
  }
  return <dialog className={s.dialog+" "+ui.panel} ref={dialog} aria-labelledby="exclusion-title" onClose={close}
    onCancel={e=>{if(busy)e.preventDefault();}}>
    <h2 id="exclusion-title">{review?"Confirmar cambios":"Asignación individual"} · {activity.code}</h2>
    <h3>{activity.title}</h3>
    <p>Marca a quienes quieras excluir solo en Notika. Desmarca para volver a usar la asignación de Classroom.</p>
    <p>Una exclusión retira la actividad del cálculo y de los pendientes. Conserva las notas guardadas y las publicaciones anteriores. No modifica Classroom.</p>
    {!review && <div className={ui.tools}>
      <input type="search" placeholder="Buscar estudiante" aria-label="Buscar estudiante" value={search} onChange={e=>find(e.target.value)}/>
      <select aria-label="Paralelo de origen" value={parallel} onChange={e=>pick(e.target.value)}>
        <option value="">Todos los paralelos</option>
        {[...new Set(book.students.map(r=>r.parallel))].map(p=><option key={p}>{p}</option>)}
      </select>
      <button aria-pressed={only} onClick={()=>filter(!only)}>Solo excluidos</button>
    </div>}
    <p aria-live="polite">{rows.filter(r=>r.checked).length} de {rows.length} excluidos en Notika · {exclude.length} por excluir · {restore.length} por reincorporar</p>
    <div className={ui.scroll}><table><thead><tr><th>{review?"Cambio":"Excluir"}</th><th>Estudiante</th><th>Paralelo</th><th>Registro actual</th></tr></thead>
      <tbody>{visible.map(({student,checked,cell})=><tr key={student.studentCode}>
        <td>{review?(checked?"Excluir":"Retirar exclusión"):<input type="checkbox" aria-label={"Excluir a "+student.displayName}
          checked={checked} disabled={!student.seatId} onChange={()=>{
            const next=new Set(changes);
            if(next.has(student.studentCode)) next.delete(student.studentCode);
            else next.add(student.studentCode);
            setChanges(next);
          }}/>}</td>
        <th scope="row">{student.displayName}</th><td>{student.parallel} · N.º {student.listNumber}</td>
        <td>{displayCell(cell).label}</td>
      </tr>)}</tbody>
    </table></div>
    {!visible.length && <p>Sin estudiantes para esta selección.</p>}
    {error && <p role="alert">{error}</p>}
    <footer><button disabled={busy} onClick={close}>Cancelar</button>
      {review && <button disabled={busy} onClick={()=>confirm(false)}>Volver</button>}
      <button className={s.primary} disabled={!changes.size || busy || !!error} onClick={()=>review?void save():confirm(true)}>
        {busy?"Guardando…":review?"Confirmar cambios":"Revisar cambios"} ({changes.size})</button>
    </footer>
  </dialog>;
}
