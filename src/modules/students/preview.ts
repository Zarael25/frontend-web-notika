import type { Course } from "../courses/catalog";
import { matchesCourse, type Entry, type StudentSheet } from "./student-excel.ts";

export const labels = {
  new: "Nuevos", existing: "Por matricular", enrolled: "Ya matriculados",
  transfer: "Traslados", duplicate: "Duplicados", conflict: "Conflictos", invalid: "Errores",
};
export const differences = {
  displayName: "nombre", hasSingleSurname: "apellido único", active: "estado de cuenta",
  email: "correo", mobilePhone: "celular",
};
type Status = keyof typeof labels;
type Result = {
  row: number; revision?: number; status: Exclude<Status, "duplicate">; studentCode?: string;
  differences?: (keyof typeof differences)[]; fromCourseId?: string;
};
export type PreviewLine = Omit<Result, "status"> & {
  status: Status; entry?: Entry; message?: string;
};

async function compare(id: string, year: string, courseId: string, rows: Entry[], signal?: AbortSignal): Promise<Result[]> {
  const params = new URLSearchParams({ id, year, resource: "enrollment-preview" });
  const response = await fetch("/api/institutions?" + params, {
    method: "POST", cache: "no-store", signal,
    headers: { "Content-Type": "application/json", "X-Notika-Client": "web" },
    body: JSON.stringify({ courseId, rows }),
  });
  if (response.status === 401) window.location.replace("/");
  if (response.status === 403) throw new Error("Solo el administrador puede revisar la importación.");
  if (response.status === 404) throw new Error("Actualiza la gestión y el curso de destino.");
  if (!response.ok) throw new Error("No se pudo comparar la hoja con Notika. Vuelve a intentarlo.");
  const data = await response.json();
  if (data?.institutionId !== id || data.academicYear !== Number(year) || data.courseId !== courseId ||
      !Array.isArray(data.results) || data.results.length !== rows.length ||
      data.results.some((line: Result, i: number) => line?.row !== rows[i].row ||
        !["new", "existing", "enrolled", "transfer", "conflict", "invalid"].includes(line.status) ||
        (["existing", "enrolled", "transfer"].includes(line.status) && !/^EST-\d+$/.test(line.studentCode ?? "")) ||
        (line.status === "transfer" && (!/^[a-f0-9]{24}$/.test(line.fromCourseId ?? "") || line.fromCourseId === courseId)) ||
        (line.differences !== undefined && (!Array.isArray(line.differences) ||
          line.differences.some(key => !Object.hasOwn(differences, key))))))
    throw new Error("La respuesta no corresponde a esta hoja y destino. Vuelve a intentarlo.");
  return data.results;
}

export async function previewImport(id: string, year: string, course: Course, sheets: StudentSheet[],
  sheet: StudentSheet, signal?: AbortSignal): Promise<PreviewLine[]> {
  if (!course.active || !sheets.includes(sheet) || !matchesCourse(sheet.title, course))
    throw new Error("El curso y la hoja no coinciden.");
  const locations = new Map<string, string[]>();
  for (const source of sheets) {
    for (const entry of [...source.rows, ...source.invalid]) {
      if (!entry.identityNumber) continue;
      const refs = locations.get(entry.identityNumber) ?? [];
      refs.push(source.name + " · fila " + entry.row);
      locations.set(entry.identityNumber, refs);
    }
  }
  const lines: PreviewLine[] = sheet.invalid.map(({ row, message }) => ({ row, message, status: "invalid" }));
  const unique: Entry[] = [];
  for (const entry of sheet.rows) {
    const refs = locations.get(entry.identityNumber) ?? [];
    if (refs.length > 1) {
      lines.push({ row: entry.row, entry, status: "duplicate",
        message: "Carnet repetido en " + refs.slice(0, 5).join(", ") + (refs.length > 5 ? "…" : ".") });
    } else unique.push(entry);
  }
  for (let i = 0; i < unique.length; i += 50) {
    const batch = unique.slice(i, i + 50);
    const results = await compare(id, year, course.id, batch, signal);
    results.forEach((result, index) => lines.push({ ...result, entry: batch[index] }));
  }
  return lines.sort((a, b) => a.row - b.row);
}

export function selectable(line: PreviewLine) {
  return !!line.entry && (line.status === "new" ||
    ((line.status === "existing" || line.status === "transfer") && !!line.studentCode &&
      Number.isInteger(line.revision) && (line.status !== "transfer" || !!line.fromCourseId)));
}

export type Outcome = { saved: boolean; message: string };

export async function confirmImport(id: string, year: string, courseId: string, selected: PreviewLine[],
  report: (row: number, result: Outcome) => void) {
  const params = new URLSearchParams({ id, year, resource: "enrollment-confirm" });
  for (const line of selected) {
    if (!selectable(line)) continue;
    const { entry, row, status: action, studentCode, revision, fromCourseId } = line;
    try {
      const response = await fetch("/api/institutions?" + params, {
        method: "POST", cache: "no-store",
        headers: { "Content-Type": "application/json", "X-Notika-Client": "web" },
        body: JSON.stringify({ ...entry, courseId, action, confirmed: true, studentCode, revision,
          ...(action === "transfer" ? { fromCourseId, confirmTransfer: true } : {}) }),
      });
      if (response.status === 409 || response.status === 400) {
        report(row, { saved: false, message: response.status === 409 ?
          "Los datos cambiaron. Actualiza la vista previa." : "Revisa los datos de esta fila." });
        continue;
      }
      if ([401, 403, 404].includes(response.status)) {
        report(row, { saved: false, message: "Revisa tu sesión, permisos y curso de destino." });
        break;
      }
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (result?.row !== row || result.courseId !== courseId || result.action !== action ||
          !/^EST-\d+$/.test(result.studentCode) || (studentCode && result.studentCode !== studentCode)) throw new Error();
      report(row, { saved: true, message: (action === "transfer" ? "Traslado realizado" :
        action === "new" ? "Alta y matrícula realizadas" : "Matrícula realizada") + " · " + result.studentCode });
    } catch {
      report(row, { saved: false, message: "Sin confirmación del servidor. Actualiza la vista previa antes de reintentar." });
      break;
    }
  }
}
