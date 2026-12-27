import { validCalendar, type Calendar } from "../periods/calendar";
import { validCourses, type Course } from "../courses/catalog";
import { validSubjects, type Subject } from "../subjects/catalog";
import { validProfiles, type Student } from "../students/directory";

export type Institution = {
  profiles?: Student[];
  subjects?: Subject[];
  groupsByYear?: Record<string, Course[]>;
  calendar?: Calendar;
  id: string;
  name: string;
  town: string;
  department?: string;
  address?: string;
  sie?: string;
  logo?: string;
  active: boolean;
  color: string;
  courses: number;
  students: number;
};

export const registryKey = "notika.demo.academicExtras.v1";
export const assignedSchoolId = "jose";

export function registrySnapshot() {
  try { return localStorage.getItem(registryKey) ?? "[]"; } catch { return null; }
}

export function readRegistry(raw = registrySnapshot()): Institution[] | null {
  if (raw === null) return null;
  try {
    const stored = JSON.parse(raw);
    const entries = Array.isArray(stored) ? stored : stored?.institutions;
    if (!Array.isArray(entries) || !entries.every(item =>
      item && typeof item.active === "boolean" &&
      (item.calendar === undefined || validCalendar(item.calendar)) &&
      (item.groupsByYear === undefined || validCourses(item.groupsByYear)) &&
      (item.subjects === undefined || validSubjects(item.subjects)) &&
      (item.profiles === undefined || validProfiles(item.profiles)) &&
      ["id", "name", "town", "color"].every(field => typeof item[field] === "string") &&
      ["address", "sie", "department", "logo"].every(field => item[field] === undefined || typeof item[field] === "string") &&
      (!item.logo || item.logo.startsWith("data:image/png;base64,")) &&
      Number.isInteger(item.courses) && Number.isInteger(item.students)
    )) return null;
    return entries;
  } catch {
    return null;
  }
}

// Only the course, subject and student prototypes still have browser-local data.
export function extras(item?: Institution) {
  return { groupsByYear: item?.groupsByYear, subjects: item?.subjects, profiles: item?.profiles };
}

export function saveRegistry(change: { kind: "update"; previous: Institution; item: Institution }) {
  const entries = readRegistry();
  if (!entries) throw new Error("No se pudieron leer los datos de prueba.");
  const current = entries.find(entry => entry.id === change.previous.id);
  if (JSON.stringify(extras(current)) !== JSON.stringify(extras(change.previous))) {
    throw new Error("Los datos cambiaron en otra pestaña. Recarga la página antes de continuar.");
  }
  const item = { id: change.item.id, ...extras(change.item), name: "", town: "", active: true,
    courses: change.item.courses, students: change.item.students, color: "cyan" };
  try {
    localStorage.setItem(registryKey, JSON.stringify([item, ...entries.filter(row => row.id !== item.id)]));
  } catch {
    throw new Error("No se pudo guardar. Comprueba el espacio disponible en este navegador.");
  }
  window.dispatchEvent(new Event(registryKey));
}
