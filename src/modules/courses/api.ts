import type { Course } from "./catalog";

const levels = { initial: "Inicial", primary: "Primaria", secondary: "Secundaria" } as const;
const shifts = { morning: "Mañana", afternoon: "Tarde", night: "Noche" } as const;
type Remote = Omit<Course, "level" | "shift" | "group"> & {
  level: keyof typeof levels; shift: keyof typeof shifts; section: string;
  institutionId: string; academicYear: number;
};
type Fields = Pick<Course, "level" | "grade" | "group" | "shift">;

function decode(row: Remote, school: string, year: string): Course {
  if (row.institutionId !== school || String(row.academicYear) !== year ||
      !Object.hasOwn(levels, row.level) || !Object.hasOwn(shifts, row.shift) ||
      !Number.isSafeInteger(row.enrollmentCount) || row.enrollmentCount < 0)
    throw new Error("La respuesta de cursos no coincide con la gestión seleccionada.");
  return { id: row.id, grade: row.grade, group: row.section, active: row.active,
    level: levels[row.level], shift: shifts[row.shift], enrollmentCount: row.enrollmentCount };
}

async function request(school: string, year: string, method: string, id?: string, body?: object) {
  const params = new URLSearchParams({ id: school, resource: "courses", year });
  if (id) params.set("course", id);
  const response = await fetch("/api/institutions?" + params, {
    method, cache: "no-store", headers: { "X-Notika-Client": "web", "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  }).catch(() => { throw new Error("Sin conexión. Vuelve a consultar los cursos antes de reintentar."); });
  if (response.status === 401) {
    window.location.replace("/");
    throw new Error("La sesión venció.");
  }
  if (response.status === 403) throw new Error("No tienes permiso para esta operación.");
  if (response.status === 404) throw new Error("La institución, la gestión o el curso no están disponibles para tu cuenta.");
  if (response.status === 400) throw new Error("Revisa el nivel, el grado, el paralelo y el turno.");
  if (response.status === 409) throw new Error(method === "POST" ?
    "Revisa si el curso ya existe, incluso entre los inactivos, y comprueba el calendario." :
    "Revisa si hay un curso duplicado o un conflicto de calendario. Los cursos con historial solo admiten cambios de estado.");
  if (!response.ok) throw new Error("No se pudo confirmar la operación. Vuelve a consultar los cursos.");
  return response.json();
}

export async function listCourses(school: string, year: string): Promise<Course[]> {
  const rows: Remote[] = await request(school, year, "GET");
  return rows.map(row => decode(row, school, year));
}

export async function saveCourse(school: string, year: string, fields: Fields | { active: boolean }, id?: string) {
  const status = "active" in fields;
  const body = status ? fields : {
    level: Object.keys(levels).find(key => levels[key as keyof typeof levels] === fields.level),
    grade: fields.grade, section: fields.group.trim().toUpperCase(),
    shift: Object.keys(shifts).find(key => shifts[key as keyof typeof shifts] === fields.shift),
  };
  const row = await request(school, year, status ? "PATCH" : id ? "PUT" : "POST", id, body);
  return decode(row, school, year);
}
