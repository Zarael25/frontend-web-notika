import { ClassroomStudents } from "./ClassroomStudents";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { SchoolClass } from "./classes";
import styles from "./subjects.module.css";
import s from "./classroomLink.module.css";

type Course = { id:string; name:string; section?:string; courseState:string; reserved:boolean };
type Catalog = { status:string; revision:number; linkedId:string; courses:Course[] };
const states:Record<string,string> = {
  ACTIVE:"Activo", ARCHIVED:"Archivado", PROVISIONED:"Por activar", DECLINED:"Rechazado", SUSPENDED:"Suspendido",
};
function title(c:Course) {
  return [c.name,c.section,states[c.courseState] ?? "No disponible",c.reserved && "Vinculado a otra clase",c.id].filter(Boolean).join(" · ");
}
async function request(url:string, body?:object, signal?:AbortSignal):Promise<Catalog> {
  const res = await fetch(url, {
    method:body ? "POST" : "GET", cache:"no-store", signal,
    headers:{"X-Notika-Client":"web","Content-Type":"application/json"},
    body:body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

export function ClassroomLink({row,label}:{row:SchoolClass;label:(id:string)=>string}) {
  const url = "/api/institutions?" + new URLSearchParams({resource:"classroom",id:row.institutionId,
    year:String(row.academicYear),classId:row.id});
  const [data,setData] = useState<Catalog>();
  const [error,setError] = useState("");
  const [choice,choose] = useState("");
  const [confirm,ask] = useState<string>();
  const [saving,save] = useState(false);
  const [notice,setNotice] = useState("");
  const [version,refresh] = useState(0);
  useEffect(()=>{
    const controller = new AbortController();
    request(url,undefined,controller.signal).then(result=>{
      if (!controller.signal.aborted) setData(result);
    }).catch(()=>{
      if (!controller.signal.aborted) setError("No se pudo consultar Classroom. Comprueba la conexión y vuelve a intentarlo.");
    });
    return ()=>controller.abort();
  },[url,version]);
  function reload() {
    setData(undefined); setError(""); choose(""); ask(undefined); refresh(n=>n+1);
  }
  async function commit() {
    if (!data || confirm === undefined || saving) return;
    save(true); setNotice("");
    try {
      const result = await request(url,{revision:data.revision,courseId:confirm});
      setNotice(confirm ? "Curso vinculado a la clase." : "Vínculo eliminado de Notika.");
      if (!confirm) reload();
      else { setData(result); choose(""); }
    } catch (err) {
      setError(err instanceof Error && err.message === "409" ?
        "La clase o el curso cambió, está inactivo o ya tiene otro vínculo. Actualiza la lista." :
        "No se pudo confirmar el cambio. Actualiza la lista para comprobar el vínculo.");
    } finally { save(false); ask(undefined); }
  }
  const linked = data?.courses.find(c=>c.id===data.linkedId);
  const selected = data?.courses.find(c=>c.id===choice);
  return <section className={s.box} aria-label="Vínculo de Google Classroom">
    <div className={s.line}><h3>Google Classroom</h3>
      <button disabled={saving || (!data && !error)} onClick={()=>{setNotice("");reload();}}>Actualizar lista</button>
    </div>
    <p>{row.courseIds.map(label).join(" / ")}</p>
    {notice && <p role="status">{notice}</p>}
    {error ? <p role="alert">{error}</p> : !data ? <p>Consultando cursos de la cuenta docente…</p> : <>
      {data.status !== "ready" && <p>{data.status === "offline" ? "Cuenta sin conectar." : "Google denegó el acceso a los cursos."} <Link href="/importaciones">Revisar conexión</Link></p>}
      <p><strong>{data.linkedId ? "Curso vinculado" : "Sin vínculo"}</strong> {linked ? title(linked) :
        data.linkedId && (data.status === "ready" ? "Sin acceso docente o curso eliminado · " : "Sin verificar · ") + data.linkedId}</p>
      {data.status === "ready" && !data.courses.length && <p>Google no devolvió cursos para esta cuenta docente.</p>}
      {confirm !== undefined ? <>
        <p>{confirm ? "¿" + (data.linkedId ? "Reemplazar el vínculo por " : "Vincular ") + selected?.name :
          "¿Quitar el vínculo con Classroom"} para todos los paralelos de esta clase? Los datos de Google se conservarán.</p>
        <div className={s.line}>
          <button disabled={saving} onClick={()=>ask(undefined)}>Cancelar</button>
          <button className={styles.primary} disabled={saving} onClick={commit}>{saving ? "Guardando…" : "Confirmar"}</button>
        </div>
      </> : <div className={s.line}>
        {data.courses.length > 0 && <>
          <select aria-label="Curso de Classroom" value={choice} onChange={e=>choose(e.target.value)}>
            <option value="">Elegir curso de Classroom ({data.courses.length})</option>
            {data.courses.map(c=><option key={c.id} value={c.id}
              disabled={c.reserved || c.courseState!=="ACTIVE" || c.id===data.linkedId}>{title(c)}</option>)}
          </select>
          <button className={styles.primary} disabled={!selected} onClick={()=>ask(choice)}>{data.linkedId ? "Cambiar vínculo" : "Vincular"}</button>
        </>}
        {data.linkedId && <button onClick={()=>ask("")}>Desvincular</button>}
      </div>}
      {linked?.courseState==="ACTIVE" && !linked.reserved && confirm===undefined &&
        <ClassroomStudents key={linked.id} row={row} label={label} revision={data.revision}/>}
    </>}
  </section>;
}
