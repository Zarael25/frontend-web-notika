export type Teacher = {
  id: string;
  institutionId: string;
  displayName: string;
  active: boolean;
  revision: number;
};

export class ChangedTeacher extends Error {}

async function request(school: string, method: string, teacher?: Teacher, body?: object) {
  const params = new URLSearchParams({ id: school, resource: "teachers" });
  if (teacher) params.set("teacher", teacher.id);
  const response = await fetch("/api/institutions?" + params, {
    method, cache: "no-store", headers: { "Content-Type": "application/json", "X-Notika-Client": "web" },
    body: body && JSON.stringify(body),
  }).catch(() => { throw new Error("Sin conexión. Actualiza la lista antes de volver a intentarlo."); });
  if (response.status === 401) {
    window.location.replace("/");
    throw new Error("La sesión venció.");
  }
  if (response.status === 400) throw new Error("Revisa el nombre del profesor.");
  if (response.status === 403) throw new Error("Solo el administrador puede gestionar profesores.");
  if (response.status === 404) throw new Error("La institución o la ficha ya no está disponible.");
  if (response.status === 409) throw new ChangedTeacher("La ficha cambió en otra sesión. Actualiza la lista y revisa los cambios.");
  if (!response.ok) throw new Error("No se pudo confirmar la operación. Actualiza la lista antes de reintentar.");
  return response.json();
}

function check(row: Teacher, school: string) {
  if (row.institutionId !== school || !row.displayName || typeof row.active !== "boolean" ||
      !Number.isSafeInteger(row.revision) || row.revision < 1 || !/^[a-f0-9]{24}$/.test(row.id))
    throw new Error("No se pudo verificar la ficha del profesor.");
  return row;
}

export async function listTeachers(school: string): Promise<Teacher[]> {
  const rows: Teacher[] = await request(school, "GET");
  return rows.map(row => check(row, school));
}

export async function saveTeacher(school: string, displayName: string, previous?: Teacher): Promise<Teacher> {
  const body = { displayName: displayName.trim().replace(/\s+/g, " "), revision: previous?.revision };
  return check(await request(school, previous ? "PUT" : "POST", previous, body), school);
}

export async function toggleTeacher(previous: Teacher): Promise<Teacher> {
  const body = { active: !previous.active, revision: previous.revision };
  return check(await request(previous.institutionId, "PATCH", previous, body), previous.institutionId);
}
