import type { Institution } from "../institutions/registry";
import type { Course } from "../courses/catalog";

// Example identifiers for the demo only. Production IDs come from the API.
export function demoCode(id: string) {
  let n = 0;
  for (const char of id) n = (n * 31 + char.charCodeAt(0)) % 1000000;
  return "EST-" + String(n).padStart(6, "0");
}

export type Student = {
  id: string;
  name: string;
  identityNumber: string;
  email: string;
  active: boolean;
};

export function validProfiles(value: Student[]) {
  return Array.isArray(value) && value.every(row => row && typeof row.id === "string" &&
    typeof row.name === "string" && typeof row.identityNumber === "string" &&
    typeof row.email === "string" && typeof row.active === "boolean");
}

// An annual count does not identify students. Await the enrollment API.
export function roster() {
  return new Map<string, Course>();
}

export function profiles(item: Institution): Student[] {
  return (item.profiles ?? []).filter(row => row.id.startsWith("local-"));
}

export function identityKey(text: string) {
  return text.toUpperCase().replace(/[\s.-]/g, "");
}

export function withProfile(item: Institution, all: Institution[], student: Student) {
  const key = identityKey(student.identityNumber);
  if (!student.name) throw new Error("Escribe el nombre completo.");
  if (!key || !/^[A-Z0-9Ñ]+$/.test(key)) throw new Error("Revisa el carnet. Usa letras, números, puntos, espacios o guiones.");
  if (all.some(school => profiles(school).some(person => person.id !== student.id && identityKey(person.identityNumber) === key))) {
    throw new Error("Ya existe una ficha con este carnet. Revisa el registro antes de continuar.");
  }
  return { ...item, profiles: [student, ...(item.profiles ?? []).filter(person => person.id !== student.id)] };
}
