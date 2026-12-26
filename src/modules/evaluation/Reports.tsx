import { defaultSeparator } from "../auth/preferences";
import { useState } from "react";
import { Download, FileSpreadsheet, Search } from "lucide-react";
import { Dialog } from "./Settings";
import { modes, reportCsv, reportData } from "./reportData";
import { enabled, type Workspace, type ReportFilters } from "./model";
import s from "./evaluation.module.css";

const defaults: ReportFilters = { category:"", query:"", mode:"grades" };
type Props = Workspace & { admin:boolean; exporting:boolean; context:string[] };

export function Reports({book,students,keyId,update,admin,exporting,context}: Props) {
  const [confirm,setConfirm] = useState(false);
  const [separator,setSeparator] = useState(defaultSeparator);
  const [result,setResult] = useState("");
  const categories = enabled(book);
  const saved = book.reportFilters ?? defaults;
  const filters = categories.some(c => c.id === saved.category) ? saved : { ...saved, category:"" };
  const data = reportData(book,students,filters);
  const { headers,rows,totals } = data;
  const ready = admin && rows.length > 0 && headers.length > 2;
  const file = ["Notika","demo",context[1],context[2],context[3],context[4],modes[filters.mode]]
    .join("-").replace(/[^\p{L}\p{N}]+/gu,"-") + ".csv";

  function change(patch: Partial<ReportFilters>) {
    setResult("");
    update({ [keyId]: { ...book, reportFilters:{ ...filters,...patch } } });
  }

  function download() {
    if (!ready || !confirm) return;
    const url = URL.createObjectURL(new Blob([reportCsv(context,data,separator)],{type:"text/csv;charset=utf-8"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = file;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url),30000);
    setConfirm(false);
    update({[keyId]:book}, [{action:"Exportación CSV", status:"Solicitada", activity:modes[filters.mode], reason:rows.length + " filas"}]);
    setResult("Descarga solicitada · " + file);
  }

  return <>
    <div className={s.actions}>
      {(Object.keys(modes) as ReportFilters["mode"][]).map(mode =>
        <button key={mode} aria-pressed={mode === filters.mode} onClick={() => change({mode})}>{modes[mode]}</button>)}
    </div>
    {!exporting && <div className={s.card}><div className={s.row}>
      {[[totals.people,"Estudiantes"],[totals.count,"Notas verificadas"],[totals.missing,"Casillas sin nota visible"]].map(([value,label]) =>
        <div key={label} className={s.grow}><h2>{value}</h2><p>{label}</p></div>)}
    </div></div>}
    <div className={s.bar}>
      <label className={s.search}><Search size={16}/><input type="search" placeholder="Nombre o código" aria-label="Buscar estudiante"
        value={filters.query} onChange={e => change({query:e.target.value})}/></label>
      <select aria-label="Categoría" value={filters.category} onChange={e => change({category:e.target.value})}>
        <option value="">Todas las categorías</option>
        {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <button onClick={() => change(defaults)}>Restablecer</button>
    </div>
    {exporting && <div className={s.card}><div className={s.row}>
      <span className={s.symbol} data-kind="tp"><FileSpreadsheet/></span>
      <div className={s.grow}><h3>Archivo CSV · UTF-8</h3><p>Incluye los filtros actuales y el contexto académico de cada fila. El Excel institucional permanece intacto.</p></div>
      <select aria-label="Separador CSV" value={separator} onChange={e => setSeparator(e.target.value)}>
        <option value=";">Punto y coma</option><option value=",">Coma</option>
      </select>
    </div></div>}
    <div className={s.bar}>
      <h2>{exporting ? "Vista previa" : modes[filters.mode]} · {headers.length > 2 ? rows.length : 0} filas</h2>
      {admin && <button className={s.primary} disabled={!ready} onClick={() => setConfirm(true)}><Download size={16}/>Exportar CSV</button>}
    </div>
    <p>{filters.mode === "missing" ? "Una fila por actividad sin calificación verificada. Puede existir una propuesta pendiente." :
      filters.mode === "averages" ? "Solo se incluyen promedios publicados. El subtotal requiere todas las categorías visibles." :
      "Se conserva la última nota verificada aunque haya una corrección pendiente."} El guion representa una celda vacía. El cero es una nota válida.</p>
    {result && <p role="status">{result}</p>}
    {rows.length && headers.length > 2 ? <div className={s.grid} tabIndex={0} role="region" aria-label="Vista previa del reporte">
      <table className={s.comparison}>
        <thead><tr>{headers.map((h,i) => <th scope="col" key={i} style={{whiteSpace:"normal",minWidth:i ? 126 : undefined}}>{h}</th>)}</tr></thead>
        <tbody>{rows.map(([name,...cells],i) => <tr key={i}>
          <th scope="row">{name}</th>{cells.map((v,j) => <td key={j}>{v || "—"}</td>)}
        </tr>)}</tbody>
      </table>
    </div> : <p className={s.empty}>{!totals.people ? "No hay estudiantes para esta selección." :
      filters.mode === "missing" ? "No hay casillas sin nota visible para estos filtros." : "Sin columnas disponibles para esta selección."}</p>}
    {confirm && ready && <Dialog title="Descargar reporte" close={() => setConfirm(false)}>
      <h3>{modes[filters.mode]} · {rows.length} filas</h3>
      <p>{context.join(" · ")}</p>
      <p>{categories.find(c => c.id === filters.category)?.name ?? "Todas las categorías"} · {totals.people} estudiantes en el filtro</p>
      <p>{file}</p><p>Se descargará una copia de los datos de demostración. No se enviará información a Google Sheets ni a los estudiantes.</p>
      <footer><button onClick={() => setConfirm(false)}>Cancelar</button><button className={s.primary} onClick={download}>Descargar CSV</button></footer>
    </Dialog>}
  </>;
}
