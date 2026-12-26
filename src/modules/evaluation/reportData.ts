import { demoCode } from "../students/directory";
import { enabled, format, numeric, type Workspace, type ReportFilters } from "./model";

export const modes = {
  grades: "Notas verificadas",
  averages: "Promedios publicados",
  missing: "Sin nota visible",
};

export function reportData(book: Workspace["book"], students: Workspace["students"], filters: ReportFilters) {
  const categories = enabled(book).filter(c => !filters.category || c.id === filters.category);
  const tasks = categories.flatMap(c => book.activities.filter(t => t.active && (t.published?.category ?? t.category) === c.id));
  const people = students.map(p => ({ ...p, code: demoCode(p.id) })).filter(p =>
    (p.name + " " + p.code).toLowerCase().includes(filters.query.trim().toLowerCase()));
  const base = ["Estudiante","Código"];
  const count = tasks.reduce((n,t) => n + people.filter(p => t.published?.scores[p.id]).length,0);
  const totals = { people: people.length, count, missing: tasks.length * people.length - count };
  if (filters.mode === "missing") {
    const headers = [...base,"Actividad","Categoría"];
    const rows = people.flatMap(p => tasks.filter(t => !t.published?.scores[p.id]).map(t => {
      const version = t.published ?? t;
      return [p.name,p.code,version.code + " · " + version.name,categories.find(c => c.id === version.category)!.name];
    }));
    return { headers, rows, totals };
  }
  if (filters.mode === "averages") {
    const subtotal = !filters.category && ["tp","ex"].every(id => categories.some(c => c.id === id)) &&
      categories.every(c => book.averages[c.id]);
    const headers = [...base,...categories.map(c => c.name + " / " + format(book.averages[c.id]?.max ?? c.max))];
    if (subtotal) headers.push("Subtotal / " + format(categories.reduce((n,c) => n + book.averages[c.id].max,0)));
    const rows = people.map(p => {
      const values = categories.map(c => book.averages[c.id]?.scores[p.id] ?? "");
      const row = [p.name,p.code,...values.map(v => v ? format(numeric(v)) : "")];
      if (subtotal) row.push(values.every(Boolean) ? format(values.reduce((n,v) => n + numeric(v),0)) : "");
      return row;
    });
    return { headers,rows,totals };
  }
  const headers = [...base,...tasks.map(t => {
    const version = t.published ?? t;
    return version.code + " · " + version.name + " / " + format(version.max);
  })];
  const rows = people.map(p => [p.name,p.code,...tasks.map(t => t.published?.scores[p.id] ?? "")]);
  return { headers,rows,totals };
}

export function reportCsv(context: string[], data: ReturnType<typeof reportData>, delimiter: string) {
  function cell(value: string) {
    const safe = /^[\s\u0000-\u001f]*[=+@-]/.test(value) ? "'" + value : value;
    return '"' + safe.replaceAll('"','""') + '"';
  }
  const headers = ["Institución","Gestión","Trimestre","Grupo","Materia",...data.headers];
  return "\uFEFF" + [headers,...data.rows.map(row => [...context,...row])]
    .map(row => row.map(cell).join(delimiter)).join("\r\n");
}
