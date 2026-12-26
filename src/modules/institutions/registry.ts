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

const directory: Institution[] = [
  { id: "jose", name: "San José", town: "Cochabamba", courses: 4, students: 124, active: true, color: "cyan" },
  { id: "elena", name: "Santa Elena", town: "Quillacollo", courses: 2, students: 62, active: true, color: "violet" },
  { id: "miguel", name: "San Miguel", town: "Sacaba", courses: 3, students: 85, active: false, color: "gray" },
];

export const registryKey = "notika.demo.institutions.v1";
export const assignedSchoolId = "jose";

export function registrySnapshot() {
  try { return localStorage.getItem(registryKey) ?? "[]"; } catch { return null; }
}

export function readRegistry(raw = registrySnapshot()): Institution[] | null {
  if (raw === null) return null;
  try {
    // Older builds stored only additions. Full snapshots also preserve removal of demo rows.
    const stored = JSON.parse(raw);
    const entries = Array.isArray(stored) ? [...stored, ...directory] : stored?.institutions;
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

type Change =
  | { kind: "create"; item: Institution }
  | { kind: "update"; previous: Institution; item: Institution }
  | { kind: "delete"; previous: Institution };

export function saveRegistry(change: Change) {
  const entries = readRegistry();
  if (!entries) throw new Error("No se pudieron leer las instituciones guardadas. Revisa el almacenamiento del navegador.");
  if (change.kind !== "create") {
    const current = entries.find(entry => entry.id === change.previous.id);
    if (!current || JSON.stringify(current) !== JSON.stringify(change.previous)) {
      throw new Error("Esta institución cambió en otra pestaña. Recarga la página antes de continuar.");
    }
  }
  let next: Institution[];
  if (change.kind === "delete") {
    next = entries.filter(entry => entry.id !== change.previous.id);
  } else {
    const item = change.item;
    if (item.sie && entries.some(entry => entry.id !== item.id && entry.sie?.toUpperCase() === item.sie?.toUpperCase())) {
      throw new Error("Ya hay una institución con este código SIE.");
    }
    next = change.kind === "create" ? [item, ...entries] : entries.map(entry => entry.id === item.id ? item : entry);
  }
  try {
    localStorage.setItem(registryKey, JSON.stringify({ institutions: next }));
  } catch {
    throw new Error("No se pudo guardar. Comprueba el espacio disponible en este navegador.");
  }
  window.dispatchEvent(new Event(registryKey));
  return next;
}
