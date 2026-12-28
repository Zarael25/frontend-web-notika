import { useEffect, useRef, useState } from "react";
import { Download, FileSpreadsheet, X } from "lucide-react";
import { ImportPreview } from "./ImportPreview";
import { useAcademicFilters } from "../navigation/AcademicSelector";
import { matchesCourse, readStudentFile, template, type StudentSheet } from "./student-excel";
import styles from "./students.module.css";

const validRows = (count: number) => count === 1 ? "1 fila válida" : count + " filas válidas";

export function ExcelImport({ refresh }: { refresh: () => void }) {
  const [open, setOpen] = useState(false);
  const { school, year } = useAcademicFilters();
  return <>
    <button onClick={() => setOpen(true)}><FileSpreadsheet size={17} />Importar Excel</button>
    {open && <ExcelDialog refresh={refresh} key={school + year} close={() => setOpen(false)} />}
  </>;
}

function ExcelDialog({ close, refresh }: { close: () => void; refresh: () => void }) {
  const { schoolName, year, rows } = useAcademicFilters();
  const courses = rows.filter(row => row.active);
  const [courseId, setCourseId] = useState("");
  const course = courses.find(row => row.id === courseId);
  const [sheets, setSheets] = useState<StudentSheet[]>([]);
  const [selected, select] = useState("");
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => { modal.current?.showModal(); }, []);
  const candidates = course ? sheets.filter(row => matchesCourse(row.title, course)) : [];
  const sheet = candidates.length === 1 ? candidates[0] : candidates.find(row => row.name === selected);

  async function download() {
    if (!course) return;
    setError(""); setBusy(true);
    try {
      const blob = new Blob([await template(course)], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "Notika - " + year + " - " + course.grade + " " + course.group + " - " + course.level + " - " + course.shift + ".xlsx";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch { setError("No se pudo crear la plantilla. Vuelve a intentarlo."); }
    finally { setBusy(false); }
  }

  async function read(file?: File) {
    setSheets([]); select(""); setError("");
    if (!course || !file) return;
    setBusy(true);
    try {
      setSheets(await readStudentFile(file));
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo leer el archivo."); }
    finally { setBusy(false); }
  }

  const reviewing = preview && course && sheet;
  return <dialog ref={modal} className={reviewing ? styles.review : styles.profile} aria-labelledby="excel-title" onCancel={e => busy ? e.preventDefault() : close()}>
    <div className={styles.header}><h2 id="excel-title">{reviewing ? "Vista previa de importación" : "Importar Excel"}</h2>
      <button type="button" disabled={busy} aria-label="Cerrar" onClick={close}><X size={18} /></button></div>
    <p>{schoolName} · {year}</p>
    {reviewing && <ImportPreview key={course.id + sheet.name} course={course} sheets={sheets} sheet={sheet}
      busy={busy} setBusy={setBusy} refresh={refresh} back={() => setPreview(false)} />}
    <div hidden={!!reviewing}>
    <p className={styles.warning}>El archivo se lee en este dispositivo. Al pulsar Vista previa se compararán las filas válidas de la hoja con Notika sin guardar cambios.</p>
    {!courses.length ? <p>Primero crea o activa un curso en esta gestión.</p> :
      <div className={styles.excel}>
        <label>Curso, paralelo y turno
          <select value={courseId} disabled={busy} onChange={e => {
            setCourseId(e.target.value); select(""); setError("");
          }}>
            <option value="">Seleccionar curso</option>
            {courses.map(row => <option key={row.id} value={row.id}>
              {row.grade}.º {row.group} · {row.level} · {row.shift}
            </option>)}
          </select>
        </label>
        <button type="button" onClick={download} disabled={!course || busy}><Download size={16} />Descargar plantilla Excel</button>
        <p>Nombre y carnet son obligatorios. En Apellido único usa True para marcarlo. En Estado de cuenta usa False para desactivarla. Deja las demás marcas vacías.</p>
        <label>Lista de estudiantes (.xlsx, hasta 5 MB)
          <input type="file" accept=".xlsx" disabled={!course || busy}
            onChange={e => void read(e.target.files?.[0])} />
        </label>
        {busy && <p role="status">Procesando Excel…</p>}
        {course && !!sheets.length && <label>Hoja del archivo
          <select value={sheet?.name ?? ""} disabled={candidates.length < 2} onChange={e => select(e.target.value)}>
            <option value="">Seleccionar hoja</option>
            {sheets.map(s => <option key={s.name} value={s.name} disabled={!candidates.includes(s)}>
              {s.name} · {s.title || "Sin título"}{!candidates.includes(s) && " · Otro curso"}
            </option>)}
          </select>
        </label>}
        {course && !!sheets.length && !candidates.length && <p role="alert">
          Ninguna hoja coincide con el grado y paralelo elegidos. Revisa el título de A1 o cambia de curso.
        </p>}
        {course && !!sheets.length && <details><summary>Hojas del archivo ({sheets.length})</summary>
          <ul>{sheets.map(s => <li key={s.name}>{s.name} · {s.title || "Sin título"} · {validRows(s.rows.length)}
            {!!s.problems.length && " · " + s.problems[0]}</li>)}</ul>
        </details>}
        {error && <p role="alert">{error}</p>}
        {sheet && <>
          <p role="status">{validRows(sheet.rows.length)} · {sheet.problems.length === 1 ? "1 error" : sheet.problems.length + " errores"} de formato</p>
          {!!sheet.numericIdentities && <p>{sheet.numericIdentities === 1 ? "1 carnet numérico" : sheet.numericIdentities + " carnets numéricos"}. Comprueba los ceros iniciales. Excel puede haberlos eliminado.</p>}
          {!!sheet.problems.length && <ul role="alert">{sheet.problems.slice(0, 15).map((issue, i) => <li key={i}>{issue}</li>)}
            {sheet.problems.length > 15 && <li>Hay más errores. Corrige los primeros y vuelve a cargar.</li>}</ul>}
        </>}
      </div>}
    <footer><button onClick={close}>Cerrar</button>
      <button className={styles.primary} disabled={busy || !course || !sheet || !(sheet.rows.length || sheet.invalid.length)}
        onClick={() => { modal.current?.scrollTo(0, 0); setPreview(true); }}>Vista previa</button>
    </footer>
    </div>
  </dialog>;
}
