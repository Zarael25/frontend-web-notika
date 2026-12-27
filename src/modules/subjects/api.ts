import type { Subject } from "./catalog";

export const isColor = (value: string) => /^#[0-9a-f]{6}$/i.test(value);
export class SubjectConflict extends Error {}

async function request(school: string, method: string, id?: string, body?: object) {
  const params = new URLSearchParams({ id: school, resource: "subjects" });
  if (id) params.set("subject", id);
  const response = await fetch("/api/institutions?" + params, {
    method, cache: "no-store", headers: { "Content-Type": "application/json", "X-Notika-Client": "web" },
    body: body && JSON.stringify(body),
  }).catch(() => { throw new Error("Sin conexión. Recarga la lista antes de volver a intentarlo."); });
  if (response.status === 401) {
    window.location.replace("/");
    throw new Error("La sesión venció.");
  }
  if (response.status === 400) throw new Error("Revisa el nombre y el color de la materia.");
  if (response.status === 403) throw new Error("Tu cuenta no tiene permiso para esta operación.");
  if (response.status === 404) throw new Error("La institución o la materia ya no está disponible.");
  if (response.status === 409) throw new SubjectConflict(method === "PATCH"
    ? "La ficha cambió o aún hay matrículas activas. Revisa la materia antes de cambiar su estado."
    : "El nombre ya está registrado o la ficha cambió. Revisa también las materias inactivas.");
  if (!response.ok) throw new Error("No se pudo confirmar la operación. Recarga la lista antes de reintentar.");
  return response.json();
}

function check(row: Subject, school: string, previous?: Subject): Subject {
  if (row.institutionId !== school || !row.name || !isColor(row.color) || typeof row.active !== "boolean" ||
      !Number.isSafeInteger(row.revision) || row.revision < 1 || !/^[a-f0-9]{24}$/.test(row.id) ||
      (previous && previous.id !== row.id))
    throw new Error("No se pudo verificar la materia.");
  return { ...row, groups: row.groups ?? previous?.groups ?? {} };
}

export async function listSubjects(school: string): Promise<Subject[]> {
  const rows: Subject[] = await request(school, "GET");
  return rows.map(row => check(row, school)).sort((a,b) => a.name.localeCompare(b.name, "es"));
}

export async function saveSubject(school: string, name: string, color: string, previous?: Subject) {
  const body = { name: name.trim().replace(/\s+/g, " "), color: color.toUpperCase(), revision: previous?.revision };
  return check(await request(school, previous ? "PUT" : "POST", previous?.id, body), school, previous);
}

export async function toggleSubject(row: Subject) {
  return check(await request(row.institutionId, "PATCH", row.id,
    { active: !row.active, revision: row.revision }), row.institutionId, row);
}
