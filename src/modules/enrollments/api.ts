type Transfer = { fromCourseId: string; toCourseId: string; at: string };
export type AnnualStudent = {
  studentId: string; displayName: string; studentCode: string; active: boolean; revision: number;
  courseId?: string; enrollmentId?: string; listNumber?: number; transfers: Transfer[];
};

const validId = (value?: string) => !!value && /^[a-f0-9]{24}$/.test(value);

function valid(row: AnnualStudent) {
  return row && validId(row.studentId) && row.displayName && /^EST-\d+$/.test(row.studentCode) &&
    typeof row.active === "boolean" && Number.isSafeInteger(row.revision) && row.revision >= 0 &&
    Array.isArray(row.transfers) && row.transfers.every(t => validId(t.fromCourseId) && validId(t.toCourseId) &&
      Number.isFinite(Date.parse(t.at))) &&
    (row.courseId === undefined ? row.enrollmentId === undefined && row.listNumber === undefined :
      validId(row.courseId) && validId(row.enrollmentId) && Number.isSafeInteger(row.listNumber) && Number(row.listNumber) > 0);
}

async function request(id: string, year: string, body?: object, transfer: boolean | "group" = false): Promise<AnnualStudent[]> {
  const params = new URLSearchParams({ id, year, resource: transfer === "group" ? "group-transfer" : transfer ? "transfer" : "enrollments" });
  const response = await fetch("/api/institutions?" + params, {
    method: body ? "POST" : "GET", cache: "no-store",
    headers: { "Content-Type": "application/json", "X-Notika-Client": "web" },
    body: body && JSON.stringify(body),
  }).catch(() => { throw new Error("Sin conexión. Actualiza la lista antes de reintentar."); });
  if (response.status === 401) window.location.replace("/");
  if (response.status === 403) throw new Error("Solo el administrador puede gestionar matrículas.");
  if (response.status === 409) throw new Error("La matrícula ya existe o cambió. Actualiza la lista antes de continuar.");
  if (response.status === 404) throw new Error("El estudiante, la gestión o el curso ya no está disponible.");
  if (!response.ok) throw new Error("No se pudo confirmar la operación. Actualiza la lista.");
  const data = await response.json();
  if (data.institutionId !== id || data.academicYear !== Number(year) || !Array.isArray(data.students) ||
      !data.students.every(valid) || new Set(data.students.map((s: AnnualStudent) => s.studentId)).size !== data.students.length)
    throw new Error("No se pudo verificar la lista de esta gestión.");
  return data.students;
}

export const listAnnual = (id: string, year: string) => request(id, year);

export async function transferGroup(id: string, year: string, selected: AnnualStudent[], courseId: string, confirmed: boolean) {
  if (!confirmed || !selected.length || selected.some(row => !row.enrollmentId || row.courseId === courseId))
    throw new Error("Revisa los estudiantes y confirma el destino.");
  const students = selected.map(({ studentId, enrollmentId, revision }) => ({
    studentId, fromEnrollmentId: enrollmentId, revision,
  }));
  const rows = await request(id, year, { students, courseId, confirmed }, "group");
  const moved = new Set(rows.filter(row => row.courseId === courseId).map(row => row.studentId));
  if (students.some(row => !moved.has(row.studentId))) throw new Error("Actualiza la lista para verificar los traslados.");
  return rows;
}

export async function saveAnnual(id: string, year: string, student: AnnualStudent, courseId: string, confirmed: boolean) {
  const transfer = !!student.enrollmentId;
  if (courseId === student.courseId || transfer !== confirmed) throw new Error("Revisa el destino y confirma el traslado.");
  const body = { studentId: student.studentId, courseId, ...(transfer ? {
    fromEnrollmentId: student.enrollmentId, revision: student.revision, confirmed: true,
  } : {}) };
  const rows = await request(id, year, body, transfer);
  if (!rows.some(row => row.studentId === student.studentId && row.courseId === courseId))
    throw new Error("Actualiza la lista para verificar el destino.");
  return rows;
}
