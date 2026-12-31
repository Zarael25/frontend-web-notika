import { useEffect, useRef, useState } from "react";
import { changeActivity, type Activity, type ActivityOperation, type SavedBook } from "./savedBook";
import s from "./evaluation.module.css";

type Props={book:SavedBook;activity:Activity;operation:ActivityOperation;close:()=>void;saved:(message:string)=>void};
const messages={edit:"Actividad actualizada",delete:"Actividad eliminada de Notika",
  archive:"Actividad archivada con su historial",restore:"Actividad restaurada"};
export function ActivityEditor({book,activity,operation,close,saved}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const [category,choose]=useState(activity.category);
  const [number,renumber]=useState(String(Number(activity.code.slice(2))));
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  useEffect(()=>{dialog.current?.showModal();},[]);
  const remove=operation==="remove";
  const value=Number(number);
  const index=book.activities.findIndex(a=>a.id===activity.id);
  const exceeds=book.students.some(student=>{
    const cell=student.cells[index];
    return cell && Math.max(cell.original??0,cell.draft??0,cell.published??0)>book.limits[category];
  });
  const used=book.activities.filter(a=>a.id!==activity.id && a.category===category).map(a=>Number(a.code.slice(2)));
  const duplicate=used.includes(value);
  const unchanged=operation==="edit" && category===activity.category && value===Number(activity.code.slice(2));
  const valid=remove || (!unchanged && !exceeds && Number.isSafeInteger(value) && value>0 && !duplicate);
  const action=remove?"Retirar de Notika":operation==="restore"?"Restaurar actividad":"Guardar cambios";
  async function submit(){
    if(!valid || busy) return;
    setBusy(true);setError("");
    try {
      const result=await changeActivity(book,activity,operation,category,value);
      saved(messages[result]);
    } catch(e) {
      setError(e instanceof Error?e.message:"No se pudo actualizar la actividad.");
      setBusy(false);
    }
  }
  return <dialog ref={dialog} className={s.dialog} aria-labelledby="activity-title" onCancel={e=>{if(busy)e.preventDefault();}} onClose={close}>
    <form onSubmit={e=>{e.preventDefault();void submit();}}>
      <h2 id="activity-title">{remove?"¿Retirar actividad?":operation==="restore"?"Restaurar actividad":"Editar actividad"}</h2>
      <h3>{activity.title}</h3>
      <p>{activity.category==="practice"?"Práctico":"Examen"} {Number(activity.code.slice(2))} · {activity.max} puntos · {book.ordinal}.º trimestre</p>
      {remove?<p>La columna desaparecerá para todos los paralelos y su número quedará libre. Si tiene notas o historial se archivará y podrás restaurarla. Si está vacía se eliminará y podrás volver a importarla.</p>:<>
        <label>Categoría<select value={category} disabled={busy} onChange={e=>{choose(e.target.value as Activity["category"]);setError("");}}>
          <option value="practice">Práctico · {book.limits.practice} puntos</option>
          <option value="exam">Examen · {book.limits.exam} puntos</option>
        </select></label>
        <label>Número<input type="number" min="1" required step="1" disabled={busy} value={number} onChange={e=>{renumber(e.target.value);setError("");}}/></label>
        {exceeds && <p role="alert">Hay notas superiores a {book.limits[category]} puntos. No se puede aplicar esta categoría.</p>}
        {duplicate && <p role="alert">Ese número ya está en uso. Elige otro número.</p>}
        <p>Se conservan las notas y el historial de todos los paralelos. {activity.max!==book.limits[category] &&
          "Los puntos se mantienen sin convertir. Si alguna nota supera el nuevo máximo, el cambio se bloqueará."}</p>
      </>}
      <p>El trabajo original de Classroom se mantiene intacto.</p>
      {error && <p role="alert">{error}</p>}
      <footer><button type="button" disabled={busy} onClick={close}>Cancelar</button>
        <button className={s.primary} type="submit" disabled={busy || !valid}>{busy?"Guardando…":action}</button></footer>
    </form>
  </dialog>;
}
