export type Assignment = {
  subjectId: string;
  teacherId: string;
  courseIds: string[];
  terms: { practice: number; exam: number }[];
};
export type SchoolClass = Omit<Assignment, "teacherId"> & {
  id: string; institutionId: string; academicYear: number; teacherId: string | null;
};

export type SubjectClass = SchoolClass & { teacherName: string | null };

async function request(id: string, year: string, input?: Assignment, filter?: { subject: string } | { teacher: string } | { course: string }) {
  const params = new URLSearchParams({ id, year, resource: "classes" });
  if (filter) {
    const [[key, value]] = Object.entries(filter);
    params.set("resource", key + "-classes");
    params.set(key, value);
  }
  const response = await fetch("/api/institutions?" + params, {
    method: input ? "POST" : "GET", cache: "no-store",
    headers: { "Content-Type": "application/json", "X-Notika-Client": "web" },
    body: input && JSON.stringify(input),
  });
  if (response.status === 401) window.location.replace("/");
  if (filter && !response.ok) throw new Error("No se pudieron consultar las clases de esta gestión.");
  if (response.status === 409) throw new Error("Revisa los cursos. Alguno ya está asignado o dejó de estar disponible. Actualiza la página.");
  if (response.status === 400) throw new Error("Revisa los cursos y los máximos trimestrales.");
  if (!response.ok) throw new Error("No se pudo confirmar la operación. Actualiza la página y revisa los datos.");
  const data = await response.json();
  const rows: SchoolClass[] = input ? [data] : data;
  if (rows.some(row => row.institutionId !== id || String(row.academicYear) !== year ||
      !row.id || !row.courseIds?.length || row.terms?.length !== 3))
    throw new Error("No se pudo verificar la clase.");
  return rows;
}

export const listClasses = (id: string, year: string) => request(id, year);
export const createClass = async (id: string, year: string, input: Assignment) => (await request(id, year, input))[0];

export async function classesForSubject(id: string, year: string, subject: string): Promise<SubjectClass[]> {
  const rows = await request(id, year, undefined, { subject });
  return rows.map(row => {
    if (row.subjectId !== subject || !("teacherName" in row) ||
        (row.teacherName !== null && typeof row.teacherName !== "string"))
      throw new Error("No se pudo verificar la materia de estas clases.");
    return { ...row, teacherName: row.teacherName };
  });
}

export async function classesForTeacher(id: string, year: string, teacher: string): Promise<SchoolClass[]> {
  const rows = await request(id, year, undefined, { teacher });
  if (rows.some(row => row.teacherId !== teacher || !row.subjectId))
    throw new Error("No se pudo verificar el profesor de estas clases.");
  return rows;
}

export type CourseClass = SubjectClass & {
  subjectName: string; subjectColor: string; subjectActive: boolean;
};

export async function classesForCourse(id: string, year: string, course: string): Promise<CourseClass[]> {
  const rows = await request(id, year, undefined, { course });
  return rows.map(row => {
    if (!Array.isArray(row.courseIds) || !row.courseIds.includes(course) || !row.subjectId ||
        !("subjectName" in row) || typeof row.subjectName !== "string" || !row.subjectName ||
        !("subjectColor" in row) || typeof row.subjectColor !== "string" || !/^#[0-9a-f]{6}$/i.test(row.subjectColor) ||
        !("subjectActive" in row) || typeof row.subjectActive !== "boolean" ||
        !("teacherName" in row) || (row.teacherName !== null && typeof row.teacherName !== "string"))
      throw new Error("No se pudieron verificar las materias de este curso.");
    return { ...row, subjectName: row.subjectName, subjectColor: row.subjectColor,
      subjectActive: row.subjectActive, teacherName: row.teacherName };
  }).sort((a,b) => a.subjectName.localeCompare(b.subjectName, "es"));
}
