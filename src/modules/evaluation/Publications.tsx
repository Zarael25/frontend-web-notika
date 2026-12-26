import { useState } from "react";
import Link from "next/link";
import { Bell, Eye, EyeOff, RefreshCw } from "lucide-react";
import { Dialog } from "./Settings";
import { average, changed, columns, enabled, format, maximum, numeric, valid, type Workspace, type Category, type Scores } from "./model";
import { reviewRows } from "./reviewModel";
import s from "./evaluation.module.css";

export function Publications({ book, students, keyId, update, admin }: Workspace & { admin: boolean }) {
  const [ids, setIds] = useState<string[]>([]);
  const [studentId, setStudentId] = useState(students[0]?.id ?? "");
  const [confirm, setConfirm] = useState<"grades" | Category | null>(null);
  const [message, setMessage] = useState("");
  const categories = enabled(book);
  const tasks = categories.flatMap(category => columns(book, category));
  const [outcome, setOutcome] = useState("ok");
  const [verified, setVerified] = useState(false);
  const changes = reviewRows(book,students);
  const possible = changes.filter(item => !item.issue);
  const selected = possible.filter(item => ids.includes(item.id));
  const visible = book.activities.filter(task => task.published?.scores[studentId]);
  const allPublic = ["tp","ex"].every(id => categories.some(c => c.id === id)) &&
    categories.every(c => book.averages[c.id]?.scores[studentId] !== undefined);
  const total = categories.reduce((sum,c) => sum + Number(book.averages[c.id]?.scores[studentId] ?? 0), 0);

  function apply() {
    if (!admin) return;
    if (confirm === "grades") {
      if (!admin || !verified || !selected.length) return;
      const events = selected.map(r => ({
        action:"Sincronización", status:outcome === "ok" ? "Verificada" : outcome === "error" ? "Error de lectura" : "Discrepancia",
        activity:r.task.code + " · " + r.task.name, student:r.person.name, before:r.previous,
        after:r.value, reason:r.reason, original:r.task.original?.[r.person.id], visible:outcome === "ok" ? r.value : r.previous
      }));
      if (outcome !== "ok") {
        update({ [keyId]: book },events);
        setMessage((outcome === "error" ? "Error de lectura" : "Discrepancia con Sheets") + " · Se conserva la última nota visible. El lote sigue pendiente en esta demo.");
        setConfirm(null);
        return;
      }
      const activities = book.activities.map(task => {
        const batch = selected.filter(item => item.task === task);
        if (!batch.length) return task;
        const { name, code, category, max } = task;
        const scores = { ...task.published?.scores };
        const reasons = { ...task.reasons };
        const revisions = { ...task.published?.revisions };
        for (const item of batch) {
          scores[item.person.id] = item.value;
          revisions[item.person.id] = (revisions[item.person.id] ?? 0) + 1;
          delete reasons[item.person.id];
        }
        return { ...task, reasons, published: { name, code, scores, category, max, revisions } };
      });
      update({ [keyId]: { ...book, activities } },events);
      setIds([]);
      setMessage("Simulación · " + selected.length + " notas aprobadas, verificadas y visibles. No se enviaron avisos.");
    } else if (confirm) {
      const scores: Scores = {};
      for (const student of students) {
        const value = average(columns(book,confirm), student.id, confirm.max);
        if (value !== null) scores[student.id] = String(value);
      }
      update({ [keyId]: { ...book, averages: { ...book.averages, [confirm.id]: { max: confirm.max, scores } } } }, [{action:"Promedio", activity:confirm.name, status:"Publicado"}]);
      setMessage(confirm.name + " · Promedios publicados para " + Object.keys(scores).length + " estudiantes con notas completas.");
    }
    setConfirm(null);
  }

  return <>
    {message && <p role="status">{message}</p>}
    <div className={s.bar}><h2>Cambios pendientes · {changes.length}</h2>
      {admin && <div className={s.actions}>
        <button disabled={!possible.some(r => r.approved)} onClick={() => setIds(possible.filter(r => r.approved).map(r => r.id))}>Seleccionar aprobados ({possible.filter(r => r.approved).length})</button>
        <button disabled={!possible.length} onClick={() => setIds(selected.length === possible.length ? [] : possible.map(t => t.id))}>
          {selected.length && selected.length === possible.length ? "Limpiar selección" : "Seleccionar disponibles"}
        </button>
        <button className={s.primary} disabled={!selected.length} onClick={() => {
          setVerified(false); setOutcome("ok"); setConfirm("grades");
        }}><RefreshCw size={16} />Sincronizar ahora ({selected.length})</button>
      </div>}
    </div>
    <p>Revisión prevista a las 20:00 · Bolivia. Sin aprobación del docente se mantiene la última nota verificada. La revisión automática aún está desactivada.</p>
    <div className={s.card}>
      {tasks.map(task => {
        const items = changes.filter(item => item.task === task);
        return <details key={task.id} open={items.length > 0 && items.length <= 3}>
          <summary className={s.row} style={{cursor:"pointer"}}>
            <div className={s.grow}><h3>▸ {task.code} · {task.name}</h3>
              <p>{items.length} pendientes · {items.filter(item => ids.includes(item.id)).length} seleccionados</p></div>
            <span className={s.badge} data-state={items.length ? "draft" : !changed(task) ? "ok" : "off"}>
              {items.length ? "Revisar" : !changed(task) ? "Verificado" : task.published ? "Revisar actividad" : "Sin notas"}
            </span>
          </summary>
          {items.map(item => <label key={item.id} className={s.row}>
            {admin && <input type="checkbox" disabled={!!item.issue} checked={ids.includes(item.id)}
              onChange={e => setIds(e.target.checked ? [...ids,item.id] : ids.filter(id => id !== item.id))} />}
            <div className={s.grow}><h3>{item.person.name}</h3>
              <p>Classroom {task.original?.[item.person.id] || "—"} · {item.reason || (item.task.manual?.[item.person.id] ? (item.previous ? "Indica el motivo en el libro" : "Registro inicial") : item.task.source === "Classroom" ? "Importación de Classroom" : "Registro inicial")}</p></div>
            <strong>{item.previous || "—"} → {item.value || "—"} / {task.max}</strong>
            {item.approved && <span className={s.badge} data-state="ok">Aprobado</span>}
            {item.issue && <span className={s.badge} data-state="error">{item.issue}</span>}
          </label>)}
        </details>;
      })}
      {!tasks.length && <p className={s.empty}>Sin actividades activas.</p>}
    </div>
    <p>Abre una actividad para comparar la definitiva con la propuesta. Solo una lectura coincidente en Google Sheets permite actualizar la vista del estudiante.</p>
    <h2>Promedios por categoría</h2>
    <p>Primero deben verificarse las notas de cada actividad. Solo se muestran promedios completos. Tras una corrección, vuelve a publicar el promedio para actualizarlo.</p>
    <div className={s.card}>
      {categories.map(c => {
        const activities = columns(book,c);
        const published = book.averages[c.id];
        const available = activities.length > 0 && activities.every(t => !changed(t) && valid(t)) &&
          students.some(person => average(activities,person.id,c.max) !== null);
        return <div key={c.id} className={s.row}>
          <span className={s.symbol} data-kind={c.id}>{published ? <Eye /> : <EyeOff />}</span>
          <div className={s.grow}><h3>{c.name} · {format(c.max)} pts</h3><p>{published ? "Publicado" : "Oculto"}</p></div>
          <div className={s.actions}>
            {admin && published && <button onClick={() => {
              const averages = { ...book.averages };
              delete averages[c.id];
              update({ [keyId]: { ...book, averages } }, [{action:"Promedio", activity:c.name, status:"Oculto"}]);
              setMessage("Promedio de " + c.name + " oculto. El subtotal también queda oculto.");
            }}>Ocultar</button>}
            <button disabled={!admin || !available} aria-label={"Publicar promedio de " + c.name} onClick={() => setConfirm(c)}>
              {published ? "Actualizar promedio" : "Publicar promedio"}
            </button>
          </div>
        </div>;
      })}
      {!categories.length && <p className={s.empty}>Sin categorías activas.</p>}
    </div>
    <div className={s.bar}><h2>Vista previa del estudiante</h2>
      <select aria-label="Estudiante de la vista previa" value={studentId} disabled={!students.length} onChange={e => setStudentId(e.target.value)}>
        {students.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
      </select>
    </div>
    <div className={s.preview}>
      {visible.map(task => <p key={task.id}>{task.published!.code} · {task.published!.name}<b>{task.published!.scores[studentId]} / {task.published!.max}</b></p>)}
      {!visible.length && <p>Sin notas publicadas</p>}
      {categories.map(c => {
        const value = book.averages[c.id]?.scores[studentId];
        return <p key={c.id}>Promedio de {c.name}<b>{value === undefined ? "Oculto" : format(numeric(value)) + " / " + format(c.max)}</b></p>;
      })}
      {allPublic && <p>Subtotal<b>{format(total)} / {format(maximum(categories))}</b></p>}
    </div>
    {admin && !!visible.length && <div className={s.header}>
      <p>Los avisos requieren una confirmación independiente.</p>
      <Link href={"/notificaciones?accion=aviso-" + encodeURIComponent(studentId)}><Bell size={17}/>Preparar aviso</Link>
    </div>}
    {confirm === "grades" && admin && <Dialog title="Sincronizar ahora" close={() => setConfirm(null)}>
      <p>Lote de {selected.length} cambios. Al confirmar también apruebas {selected.filter(r => !r.approved).length} propuestas pendientes.</p>
      <div style={{maxHeight:"26vh", overflow:"auto"}}>
        {selected.map(item => <p key={item.id}>{item.person.name} · {item.task.code} · <b>{item.previous || "—"} → {item.value}</b></p>)}
      </div>
      <p>Simulación de Google Sheets</p>
      <select aria-label="Resultado de la simulación" value={outcome} onChange={e => setOutcome(e.target.value)}>
        <option value="ok">Escritura y lectura coincidentes</option>
        <option value="error">Error de lectura</option>
        <option value="different">Valor diferente</option>
      </select>
      <fieldset><legend>Confirmación del docente</legend>
        <label><input type="checkbox" checked={verified} onChange={e => setVerified(e.target.checked)} />Simular contraseña confirmada</label>
      </fieldset>
      <p>En producción se pedirá de nuevo tu contraseña. Esta prueba no usa credenciales ni modifica Sheets.</p>
      <footer><button onClick={() => setConfirm(null)}>Cancelar</button>
        <button className={s.primary} disabled={!verified} onClick={apply}>Simular aprobación y sincronización</button>
      </footer>
    </Dialog>}
    {confirm && confirm !== "grades" && admin && <Dialog title="Mostrar promedio" close={() => setConfirm(null)}>
        <p>Se mostrará el promedio de {confirm.name} en la vista previa. No se enviarán avisos.</p>
      <footer><button onClick={() => setConfirm(null)}>Cancelar</button>
        <button className={s.primary} onClick={apply}>Confirmar</button>
      </footer>
    </Dialog>}
  </>;
}


