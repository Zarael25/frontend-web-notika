import { useEffect, useState } from "react";
import { ArrowRight, Layers } from "lucide-react";
import Link from "next/link";
import { useAcademicFilters } from "../navigation/AcademicSelector";
import { calendarFor, orderedYears } from "../periods/calendar";
import { annualLimits, type Annual } from "./annual";
import s from "./evaluation.module.css";

export function AnnualCategories() {
  const {institution,year}=useAcademicFilters();
  const period=year.slice(-4);
  if (!institution || !period) return null;
  const previous=orderedYears(calendarFor(institution)).find(y=>y<period);
  return <Editor key={institution.id+period} id={institution.id} name={institution.name} year={period} previous={previous}/>;
}

function Editor({id,name,year,previous}:{id:string;name:string;year:string;previous?:string}) {
  const [saved,setSaved]=useState<Annual>();
  const [practice,setPractice]=useState("");
  const [exam,setExam]=useState("");
  const [busy,setBusy]=useState(false);
  const [review,setReview]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  function display(data:Annual) {
    setPractice(String(data.practice)); setExam(String(data.exam));
  }
  useEffect(()=>{
    let live=true;
    annualLimits(id,year).then(data=>{
      if (live) {setSaved(data); display(data);}
    }).catch(e=>{if (live) setError(e.message);});
    return ()=>{live=false;};
  },[id,year]);

  async function apply(copy?:string) {
    if (!saved || busy) return;
    setBusy(true);setError("");setNotice("");
    try {
      if (copy) {
        const data=await annualLimits(id,copy);
        if (data.mixed) throw new Error("La gestión anterior tiene máximos diferentes. Revisa sus categorías.");
        display(data);setNotice("Valores copiados de "+copy+". Revisa los puntos antes de guardar.");
      } else {
        const data=await annualLimits(id,year,{practice:Number(practice),exam:Number(exam),revision:saved.revision});
        setSaved(data);display(data);setReview(false);
        setNotice("Máximos guardados para todas las materias de la gestión "+year+".");
      }
    } catch (e) {setReview(false);setError(e instanceof Error?e.message:"No se pudo completar la operación.");}
    finally {setBusy(false);}
  }
  const changed=saved && (!saved.configured || saved.mixed || saved.practice!==Number(practice) || saved.exam!==Number(exam));
  const valid=[practice,exam].every(n=>Number.isSafeInteger(Number(n)) && Number(n)>0);
  return <section className={s.page}>
    <div className={s.header}><div><h1>Categorías y ponderaciones</h1><p>{name} · Gestión {year}</p></div>
      <Link href="/actividades">Actividades <ArrowRight size={17}/></Link></div>
    <p className={s.note}>Estos máximos se aplican a todas las materias y paralelos durante los tres trimestres de la gestión.</p>
    {error && <p role="alert">{error}</p>}
    {!saved && !error && <p role="status">Consultando máximos…</p>}
    {notice && <p role="status">{notice}</p>}
    {saved && <>
      {saved.mixed && <p role="alert">Hay máximos diferentes en las clases existentes. Los valores mostrados son una propuesta. Al guardar se unificarán para toda la gestión.</p>}
      <div className={s.bar}><h2>Subtotal · {valid?Number(practice)+Number(exam):"—"} puntos</h2>
        {previous && <button disabled={busy || review} onClick={()=>void apply(previous)}>Copiar de {previous}</button>}</div>
      <div className={s.card}>
        <div className={s.stripe}><span data-kind="tp" style={{flex:Number(practice)||0}}/><span data-kind="ex" style={{flex:Number(exam)||0}}/></div>
        {(["tp","ex"] as const).map(kind=>{
          const title=kind==="tp"?"Prácticos":"Exámenes";
          return <label className={s.row} key={kind}>
            <span className={s.symbol} data-kind={kind}><Layers size={22}/></span>
            <span className={s.grow}><strong>{title}</strong></span>
            <input type="number" aria-label={"Máximo de "+title} min={1} step={1} required style={{width:110}}
              value={kind==="tp"?practice:exam} disabled={busy || review}
              onChange={e=>{setNotice("");(kind==="tp"?setPractice:setExam)(e.target.value);}}/> pts
          </label>;
        })}
      </div>
      {!valid && <p role="alert">Usa números enteros mayores que cero.</p>}
      <p>{saved.classes} clases existentes · Las clases nuevas heredarán estos valores. El subtotal no representa la nota final.</p>
      {review && <p className={s.note}>¿Aplicar {practice} puntos para prácticos y {exam} para exámenes en toda la gestión {year}? Se conservarán las notas registradas. Los promedios publicados con otros máximos dejarán de mostrarse hasta que se revisen.</p>}
      <div className={s.actions}>
        {review && <button disabled={busy} onClick={()=>setReview(false)}>Cancelar</button>}
        <button className={s.primary} disabled={!valid || !changed || busy} onClick={()=>review?void apply():setReview(true)}>
          {busy?"Procesando…":review?"Confirmar para toda la gestión":"Guardar máximos"}</button>
      </div>
    </>}
  </section>;
}
