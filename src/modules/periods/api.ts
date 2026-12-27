import type { Calendar } from "./calendar";

type Year = { academicYear: number; selectedTerm: number };
type Result = { activeAcademicYear: number | null; revision: number; years: Year[] };

export async function loadCalendar(id: string, body?: {academicYear: number; ordinal?: number; revision?: number}): Promise<Calendar> {
  const updating = body?.ordinal !== undefined;
  const resource = updating ? "current-period" : "years";
  const response = await fetch("/api/institutions?id=" + id + "&resource=" + resource, {
    method: updating ? "PUT" : body ? "POST" : "GET",
    headers: { "X-Notika-Client": "web", "Content-Type": "application/json" },
    body: body && JSON.stringify(body), cache: "no-store",
  });
  if (response.status === 401) window.location.replace("/");
  if (response.status === 409) throw new Error(updating ?
    "El calendario cambió. Recarga la página antes de confirmar." :
    "La gestión ya existe o el calendario cambió. Recarga la página.");
  if (!response.ok) throw new Error("No se pudo confirmar la operación. Revisa la conexión y vuelve a consultar la gestión.");
  const result: Result = await response.json();
  return {
    active: String(result.activeAcademicYear ?? ""),
    revision: result.revision,
    years: Object.fromEntries(result.years.map(year => [year.academicYear, year.selectedTerm])),
  };
}
