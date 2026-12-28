import { useEffect, useState } from "react";
import { useAcademicFilters } from "../navigation/AcademicSelector";
import type { Course } from "../courses/catalog";
import type { StudentSheet } from "./student-excel";
import { confirmImport, selectable, type Outcome, differences, labels, previewImport, type PreviewLine } from "./preview";
import styles from "./students.module.css";

type Props = { course: Course; sheets: StudentSheet[]; sheet: StudentSheet; busy: boolean; setBusy: (value: boolean) => void; refresh: () => void; back: () => void };
const statuses = Object.keys(labels) as (keyof typeof labels)[];
const courseLabel = (row: Course) => row.grade + ".º " + row.group + " · " + row.level + " · " + row.shift;
const descriptions = {
  new: "Crear ficha y matrícula", existing: "Usar ficha existente y matricular",
  enrolled: "Ya está en el destino", conflict: "Carnet o matrícula en conflicto. Revisar manualmente.",
  invalid: "Revisa los datos de la fila.", transfer: "Requiere confirmar el traslado", duplicate: "Carnet repetido",
};

export function ImportPreview({ course, sheet, sheets, busy, setBusy, refresh, back }: Props) {
  const { school, year, rows } = useAcademicFilters();
  const [lines, setLines] = useState<PreviewLine[]>();
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const [filter, setFilter] = useState<keyof typeof labels | "all" | "pending">("all");
  const [page, setPage] = useState(0);
  const [selected, select] = useState<number[]>([]);
  const [outcomes, setOutcomes] = useState<Record<number, Outcome>>({});
  const [finished, finish] = useState(false);
  const chosen = (lines ?? []).filter(line => selected.includes(line.row));
  const transfers = chosen.filter(line => line.status === "transfer").length;
  const reported = Object.values(outcomes);
  const saved = reported.filter(result => result.saved).length;

  async function save() {
    if (busy || finished || !chosen.length) return;
    const question = "¿Confirmas " + chosen.length + " filas para " + courseLabel(course) +
      " (" + year + ")? Incluye " + transfers + " traslados." +
      (transfers ? " Se cerrarán las inscripciones activas de origen y se conservará el historial." : "");
    if (!window.confirm(question)) return;
    setBusy(true);
    setPage(0); setFilter("all");
    try {
      await confirmImport(school, year.slice(-4), course.id, chosen,
        (row, result) => setOutcomes(previous => ({ ...previous, [row]: result })));
    } finally {
      setBusy(false); finish(true); refresh();
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    previewImport(school, year.slice(-4), course, sheets, sheet, controller.signal)
      .then(data => { if (!controller.signal.aborted) {
        setLines(data);
        select(data.filter(line => selectable(line) && line.status !== "transfer" && !line.differences?.length)
          .map(line => line.row));
      } })
      .catch(e => {
        if (!controller.signal.aborted) setError(e instanceof TypeError ? "No se pudo conectar con Notika." : e.message);
      });
    return () => controller.abort();
  }, [school, year, course, sheets, sheet, attempt]);
  const results = (lines ?? []).filter(row => filter === "pending"
    ? selected.includes(row.row) && !outcomes[row.row]?.saved
    : filter === "all" || row.status === filter);
  const size = 10;
  const start = page * size;
  const count = (status: keyof typeof labels) => lines?.filter(line => line.status === status).length ?? 0;
  return <div className={styles.summary}>
    <div className={styles.destination}>
      <div><small>Hoja de Excel · {sheet.name}</small><strong>{sheet.title}</strong></div>
      <div><small>Destino en Notika</small><strong>{courseLabel(course)}</strong></div>
    </div>
    <p className={styles.warning}>Se conservan las fichas, contraseñas y estados existentes. Marca individualmente los traslados y las filas con diferencias.</p>
    {error ? <p role="alert">{error}</p> : !lines ? <p role="status">Comparando con Notika…</p> : <>
      <div className={styles.totals} aria-label="Filtrar resultados">
        <button aria-pressed={filter === "all"} onClick={() => { setFilter("all"); setPage(0); }}>Total <b>{lines.length}</b></button>
        {statuses.map(status => <button key={status} disabled={!count(status)} aria-pressed={filter === status}
          onClick={() => { setFilter(status); setPage(0); }}>{labels[status]} <b>{count(status)}</b></button>)}
      </div>
      <ol key={filter + page} className={styles.lines}>
        {results.slice(start, start + size).map(line => {
          const source = rows.find(row => row.id === line.fromCourseId);
          const entry = line.entry;
          return <li key={line.row}>
            <span>Fila {line.row}</span>
            <div><strong>{entry?.displayName ?? "Datos inválidos"}</strong>
              {entry && <small>Carnet · ••{entry.identityNumber.length > 2 ? entry.identityNumber.slice(-2) : ""}{line.studentCode && " · " + line.studentCode}</small>}
              {entry && <small>Excel · {entry.active ? "Activa" : "Inactiva"}{entry.hasSingleSurname && " · Apellido único"}</small>}
            </div>
            <div><strong>{outcomes[line.row]?.message ?? (finished ?
                (selected.includes(line.row) ? "Pendiente de procesar" : "Omitida") : line.message ?? descriptions[line.status])}</strong>
              {selectable(line) && !finished && <label className={styles.pick}>
                <input type="checkbox" disabled={busy} checked={selected.includes(line.row)}
                  aria-label={(line.status === "transfer" ? "Confirmar traslado" : "Incluir") + " · fila " + line.row}
                  onChange={e => select(e.target.checked ? [...selected, line.row] : selected.filter(n => n !== line.row))} />
                {line.status === "transfer" ? "Confirmar traslado" : "Incluir"}
              </label>}
              {line.status === "transfer" && <small>Origen · {source ? courseLabel(source) : "Otro curso"}</small>}
              {!!line.differences?.length && <small className={styles.difference}>
                Difiere de la ficha en {line.differences.map(key => differences[key]).join(", ")}.
              </small>}
            </div>
          </li>;
        })}
      </ol>
      <div className={styles.decision}>
        {finished ? <>
          <strong role="status">{saved} guardadas · {reported.length - saved} por revisar · {chosen.length - reported.length} pendientes · {lines.length - chosen.length} omitidas</strong>
          {saved < chosen.length && <button aria-pressed={filter === "pending"}
            onClick={() => { setPage(0); setFilter("pending"); }}>Ver filas sin confirmar</button>}
          <button onClick={() => {
            finish(false); setOutcomes({}); setLines(undefined); select([]); setFilter("all"); setPage(0); retry(v => v + 1);
          }}>Actualizar vista previa</button>
        </> : busy ? <strong role="status">Procesadas {reported.length} de {chosen.length} · No cierres la página.</strong> : <>
          <span>Toda la hoja · {chosen.length} seleccionadas · {transfers} traslados</span>
          <button disabled={!chosen.length} onClick={() => select([])}>Desmarcar todas</button>
          <button className={styles.primary} disabled={!chosen.length} onClick={save}>Confirmar importación</button>
        </>}
      </div>
    </>}
    <footer>
      <button disabled={busy} onClick={back}>Volver al archivo</button>
      {error && <button className={styles.primary} onClick={() => { setError(""); retry(v => v + 1); }}>Reintentar</button>}
      {lines && <><small role="status">{start + 1}–{Math.min(start + size, results.length)} de {results.length}</small>
        <button disabled={!page} onClick={() => setPage(page - 1)}>Anterior</button>
        <button disabled={start + size >= results.length} onClick={() => setPage(page + 1)}>Siguiente</button></>}
    </footer>
  </div>;
}
