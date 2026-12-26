import type { Institution } from "../institutions/registry";
import { coursesFor, type Course } from "../courses/catalog";
import { calendarFor } from "../periods/calendar";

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

const first = ["Alba", "Bruno", "Camila", "Diego", "Elena", "Fabián", "Gabriela", "Hugo",
  "Iris", "Julián", "Kiara", "Lucas", "Mía", "Nicolás", "Olivia", "Pablo"];
const last = ["Ríos", "Solís", "Cruz", "Prado", "Luna", "Vega", "Rojas", "Valle", "Paz", "Campos", "Lago", "Flores"];

// Fixed demo rosters. Keep an ID stable across terms even if another group changes size.
export function roster(item: Institution, year: string, term: number, rows: Course[]) {
  const result = new Map<string, Course>();
  for (const row of rows) {
    for (let i = 0; i < row.enrollment[term]; i++) {
      result.set([item.id, year, row.id, i].join("-"), row);
    }
  }
  return result;
}

export function profiles(item: Institution): Student[] {
  const saved = item.profiles ?? [];
  const overrides = new Map(saved.map(row => [row.id, row]));
  const result = saved.filter(row => row.id.startsWith("local-"));
  for (const year of Object.keys(calendarFor(item).years)) {
    const rows = coursesFor(item, year);
    let index = 0;
    for (const row of rows) {
      for (let i = 0; i < Math.max(...row.enrollment); i++, index++) {
        const id = [item.id, year, row.id, i].join("-");
        const code = item.id.toUpperCase() + year + String(index + 1).padStart(3, "0");
        result.push(overrides.get(id) ?? {
          id, name: first[index % first.length] + " " + last[Math.floor(index / first.length) % last.length] +
            " " + last[(index + Number(year)) % last.length],
          identityNumber: "DEMO-" + code, email: code.toLowerCase() + "@example.invalid", active: true,
        });
      }
    }
  }
  return result;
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
