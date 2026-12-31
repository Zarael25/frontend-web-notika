import { useState } from "react";
import type { SchoolClass } from "./classes";
import s from "./classroomLink.module.css";
import styles from "./subjects.module.css";

type Match = {userId:string; name:string; status:"linked"|"suggested"|"blocked"|"ambiguous"|"pending"; studentCode:string};
type Local = {studentCode:string; displayName:string; courseId:string; linked:boolean};
type View = {revision:number; students:Match[]; local:Local[]};
const labels = {linked:"Vinculado",suggested:"Sugerencia por nombre",ambiguous:"Nombre ambiguo",
  pending:"Revisión manual",blocked:"Vinculado fuera de esta lista"};

export function ClassroomStudents({row,label,revision}:{row:SchoolClass;label:(id:string)=>string;revision:number}) {
  const [data,setData] = useState<View>();
  const [chosen,setChosen] = useState<Record<string,string>>({});
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [confirm,setConfirm] = useState(false);
  const [notice,setNotice] = useState("");
  const [pending,setPending] = useState(false);
  const [manual,setManual] = useState(false);
  const pairs = Object.entries(chosen).filter(([,code])=>code).map(([userId,studentCode])=>({userId,studentCode}));
  const used = new Set(pairs.map(p=>p.studentCode));
  const linked = data?.students.filter(r=>r.status==="linked") ?? [];
  const needsReview = (r:Match)=>r.status!=="linked" && r.status!=="suggested";
  const available = data?.local.filter(r=>!r.linked) ?? [];
  const missing = data?.local.filter(r=>!linked.some(l=>l.studentCode===r.studentCode) && !used.has(r.studentCode)) ?? [];
  const describe = (person:Local)=>person.displayName+" · "+person.studentCode+" · "+label(person.courseId);
  async function load(save:boolean) {
    if (busy) return;
    setBusy(true); setError(""); setNotice(""); setConfirm(false);
    const params = new URLSearchParams({id:row.institutionId,year:String(row.academicYear),classId:row.id,resource:"classroom-students"});
    try {
      const res=await fetch("/api/institutions?"+params,{
        method:save?"POST":"GET",cache:"no-store",headers:{"X-Notika-Client":"web","Content-Type":"application/json"},
        body:save?JSON.stringify({revision:data?.revision,confirmed:true,pairs}):undefined
      });
      if (!res.ok) throw new Error(String(res.status));
      const view:View=await res.json();
      if (!save && !data && view.revision!==revision) throw new Error("409");
      setData(view); setChosen({}); setManual(false); setPending(false);
      if (save) setNotice("Vínculos guardados · "+pairs.length);
    } catch (err) {
      setError(err instanceof Error && err.message==="409" ?
        "Cambió la clase, una inscripción o el acceso a Classroom. Actualiza la lista de cursos y vuelve a comparar." :
        "No se pudo verificar la lista completa. Vuelve a consultar antes de guardar.");
    } finally { setBusy(false); }
  }
  function suggest() {
    const next={...chosen};
    for (const r of data?.students ?? []) {
      if (r.status==="suggested" && !next[r.userId] && !Object.values(next).includes(r.studentCode)) next[r.userId]=r.studentCode;
    }
    setChosen(next);
  }
  return <div className={s.matches}>
    <div className={s.line}>
      <button className={styles.primary} disabled={busy || confirm} onClick={()=>void load(false)}>
        {busy?"Procesando…":data?"Volver a comparar":"Comparar estudiantes"}
      </button>
      {data && <p role="status">Classroom · {data.students.length} · Inscritos en Notika · {data.local.length} · Vinculados · {linked.length} · Sugerencias · {data.students.filter(r=>r.status==="suggested").length}</p>}
    </div>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {data && !error && <fieldset disabled={busy} className={s.review}>
      <legend>{confirm?"Confirmar correspondencias":"Correspondencia de estudiantes"}</legend>
      <p>El vínculo se reutiliza en otras clases. Revisa el código y el paralelo antes de guardar. Solo se guardarán las parejas seleccionadas.</p>
      {!confirm && <div className={s.line}>
        <button onClick={suggest}>Seleccionar sugerencias</button>
        <button disabled={!pairs.length} onClick={()=>setChosen({})}>Limpiar selección</button>
        <button aria-pressed={manual} onClick={()=>{setManual(!manual);setPending(false);}}>
          {manual?"Mostrar todos":"Revisión manual ("+data.students.filter(needsReview).length+")"}
        </button>
        <label><input type="checkbox" checked={pending} onChange={e=>{setPending(e.target.checked);setManual(false);}}/> Sin seleccionar</label>
      </div>}
      <div className={s.list}>
        {data.students.filter(r=>confirm ? !!chosen[r.userId] : manual ? needsReview(r) : !pending || (r.status!=="linked" && !chosen[r.userId])).map(r=>{
          const person=data.local.find(l=>l.studentCode===(r.status==="linked"?r.studentCode:chosen[r.userId]));
          const suggestion = !confirm && !person && r.status==="suggested" && data.local.find(l=>l.studentCode===r.studentCode);
          return <div key={r.userId} className={s.pair}>
            <div><strong>{r.name}</strong><p>{labels[r.status]} · Google …{r.userId.slice(-6)}</p>
              {suggestion && <p>Propuesta · {describe(suggestion)}</p>}</div>
            {person && (confirm || r.status==="linked") ? <span>{describe(person)}</span> :
              r.status==="blocked" ? <span>Revisar matrícula e inscripción</span> :
              <select aria-label={"Estudiante de Notika para "+r.name} value={chosen[r.userId] ?? ""}
                onChange={e=>setChosen({...chosen,[r.userId]:e.target.value})}>
                <option value="">Dejar pendiente</option>
                {available.map(l=><option key={l.studentCode} value={l.studentCode}
                  disabled={used.has(l.studentCode) && chosen[r.userId]!==l.studentCode}>
                  {r.studentCode===l.studentCode?"Sugerido · ":""}{describe(l)}
                </option>)}
              </select>}
          </div>;
        })}
      </div>
      {!confirm && <details><summary>Inscritos sin pareja en esta comparación · {missing.length}</summary>
        {missing.map(l=><p key={l.studentCode}>{describe(l)}</p>)}
      </details>}
      <div className={s.line}>
        {confirm && <button onClick={()=>setConfirm(false)}>Volver</button>}
        <button className={styles.primary} disabled={!pairs.length || used.size!==pairs.length}
          onClick={()=>confirm ? void load(true) : setConfirm(true)}>
          {confirm?"Confirmar vínculos":"Revisar selección"} ({pairs.length})
        </button>
      </div>
    </fieldset>}
  </div>;
}
