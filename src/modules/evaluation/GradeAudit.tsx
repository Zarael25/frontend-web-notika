import {useEffect,useState} from "react";
import {classesForCourse} from "../subjects/classes";
import {readGradeAudit,type AuditEntry} from "./savedBook";
import s from "./evaluation.module.css";
import ui from "./submissions.module.css";

const labels:Record<string,string>={
  "notice.history":"Consulta del historial de envíos",
  "notice.retry":"Reintento de entregas pendientes",
  "notice.preview":"Vista previa de avisos y comunicados",
  "notice.confirm":"Entrega en bandeja",
  "notice.replay":"Confirmación repetida sin nuevo envío",
  "notice.recipients":"Consulta de destinatarios y notas pendientes",
  "review.daily":"Resumen diario de Luzmin",
  "review.approved":"Aprobación de notas","review.rejected":"Rechazo de notas",
  "sheet.verify":"Verificación y publicación de notas",
  "sheet.sync":"Envío controlado de notas",
  "sheet.syncPreview":"Vista previa de sincronización",
  "sheet.headers":"Revisión de encabezados","sheet.writeHeaders":"Fechas y títulos en Sheets",
  "sheet.codes":"Revisión de SIGLA","sheet.fill":"Escritura de SIGLA",
  "sheet.read":"Consulta de destinos","sheet.preview":"Validación de pestañas","sheet.link":"Vínculo con Sheets",
  "class.gradebook":"Consulta de calificaciones","grade.comparison":"Comparación de notas",
  "grade.drafts":"Guardado de borradores","activity.exclusions":"Cambio de asignación individual",
  "activity.edit":"Edición de actividad","activity.remove":"Retiro de actividad","activity.archive":"Archivo de actividad",
  "activity.delete":"Eliminación de actividad","activity.restore":"Restauración de actividad",
  "class.registerWork":"Registro de actividades","class.importGrades":"Importación de notas",
  "class.replayImport":"Reintento de importación","class.readSubmissions":"Consulta de entregas"
};
const roles={owner:"Administrador",assistant:"Asistente",student:"Estudiante"};
const statuses={success:"Correcto",denied:"Acceso denegado",failed:"Falló"};
type Props={school:string;year:string;course:string;subject:string;ordinal:number};
export function GradeAudit({school,year,course,subject,ordinal}:Props){
  const [entries,setEntries]=useState<AuditEntry[]|null>();
  const [attempt,retry]=useState(0);
  const [action,pick]=useState("");
  const [role,choose]=useState("");
  const [status,filter]=useState("");
  useEffect(()=>{
    const controller=new AbortController();
    async function read(){
      const classes=await classesForCourse(school,year,course);
      const matches=classes.filter(c=>c.subjectActive && c.subjectId===subject);
      if(matches.length!==1 || controller.signal.aborted)throw new Error();
      const rows=await readGradeAudit(school,year,matches[0].id,ordinal,controller.signal);
      if(!controller.signal.aborted)setEntries(rows);
    }
    read().catch(()=>{if(!controller.signal.aborted)setEntries(null);});
    return ()=>controller.abort();
  },[school,year,course,subject,ordinal,attempt]);
  const visible=entries?.filter(e=>(!role || role===e.role) && (!status || status===e.status) && (!action || action===e.action));
  return <section className={s.card+" "+ui.preview}>
    <div className={s.bar}><h2>Auditoría de evaluación</h2>
      <button disabled={entries===undefined} onClick={()=>{setEntries(undefined);retry(n=>n+1);}}>Actualizar historial</button></div>
    <p>Hasta 100 eventos recientes de esta clase y trimestre. Los registros anteriores sin trimestre se omiten. Las horas corresponden a Bolivia.</p>
    {entries===undefined?<p role="status">Consultando historial…</p>:!entries?<p role="alert">No se pudo consultar la auditoría. Revisa la clase y tus permisos.</p>:<>
      <div className={ui.tools}>
        <select aria-label="Acción" value={action} onChange={e=>pick(e.target.value)}><option value="">Todas las acciones</option>
          {Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
        <select aria-label="Rol" value={role} onChange={e=>choose(e.target.value)}><option value="">Todos los roles</option>
          {Object.entries(roles).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
        <select aria-label="Resultado" value={status} onChange={e=>filter(e.target.value)}><option value="">Todos los resultados</option>
          {Object.entries(statuses).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
      </div>
      {!visible?.length?<p>Sin eventos para esta selección.</p>:<div className={ui.scroll}><table aria-label="Historial de evaluación">
        <thead><tr><th>Fecha y hora</th><th>Rol</th><th>Acción</th><th>Resultado</th><th>Cambios</th><th>Revisión de clase</th></tr></thead>
        <tbody>{visible.map((e,i)=><tr key={i}>
          <td>{new Date(e.at).toLocaleString("es-BO",{timeZone:"America/La_Paz"})}</td>
          <td>{roles[e.role]}</td><td>{labels[e.action]??e.action}</td>
          <td><span className={ui.dot} data-action={e.status==="success"?"create":e.status==="failed"?"change":"conflict"}/> {statuses[e.status]}</td>
          <td>{e.count??"—"}</td><td>{e.before!=null && e.after!=null?e.before+" → "+e.after:"—"}</td>
        </tr>)}</tbody>
      </table></div>}
    </>}
  </section>;
}
