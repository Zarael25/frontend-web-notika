export type Student = {
  enrollmentId?: string; revision?: number;
  displayName: string; studentCode: string; listNumber?: number;
  status: "enrolled" | "alternative" | "unassigned";
  subjectName?: string; color?: string;
};

export type RosterData = {
  institutionId: string; academicYear: number; classId: string; courseId: string;
  enrolledOnly: boolean; students: Student[];
};

type Seat = { enrollmentId: string; revision: number };
export type Registration = (Seat & { action: "enroll" | "withdraw" } | { students: Seat[] }) & { confirmed: true };

export async function loadRoster(id: string, year: number, classId: string, course: string,
  change?: Registration): Promise<RosterData> {
  const resource = change && "students" in change ? "group-registration" : change ? "registrations" : "roster";
  const params = new URLSearchParams({ id, year: String(year), classId, course, resource });
  const response = await fetch("/api/institutions?" + params, {
    method: change ? "POST" : "GET", cache: "no-store",
    headers: change ? { "Content-Type": "application/json", "X-Notika-Client": "web" } : undefined,
    body: change && JSON.stringify(change),
  });
  if (response.status === 401) window.location.replace("/");
  if (response.status === 409 && resource === "group-registration")
    throw new Error("Se canceló la selección por un cambio de matrícula o de especialidad. Actualiza la lista.");
  if (response.status === 409) throw new Error("Revisa la matrícula y las alternativas activas del grupo. Actualiza la lista.");
  if (change && !response.ok) throw new Error("No se pudo confirmar el cambio. Actualiza la lista y revisa el curso y la materia.");
  if (!response.ok) throw new Error("No se pudo consultar la lista del paralelo.");
  const data: RosterData = await response.json();
  if (data.institutionId !== id || data.academicYear !== year || data.classId !== classId ||
      data.courseId !== course || typeof data.enrolledOnly !== "boolean" || !Array.isArray(data.students) ||
      data.students.some(s => !s.displayName || !s.studentCode ||
        !["enrolled", "alternative", "unassigned"].includes(s.status) ||
        (data.enrolledOnly && s.status !== "enrolled") || (s.color && !/^#[a-f0-9]{6}$/i.test(s.color))))
    throw new Error("No se pudo verificar la lista de estudiantes.");
  return data;
}
