import type { Institution } from "../institutions/registry";
import { coursesFor, hasSampleSubjects } from "../courses/catalog";

export type Subject = {
  id: string;
  name: string;
  groups: Record<string, string[]>;
};

export function validSubjects(entries: Subject[]) {
  return Array.isArray(entries) && entries.every(item => item && typeof item.id === "string" &&
    typeof item.name === "string" && item.name.trim() && item.groups && typeof item.groups === "object" &&
    !Array.isArray(item.groups) && Object.entries(item.groups).every(([year, ids]) =>
      /^[1-9]\d{3}$/.test(year) && Array.isArray(ids) && ids.every(id => typeof id === "string")));
}

export function subjectsFor(item: Institution): Subject[] {
  if (item.subjects) return item.subjects;
  if (item.id !== "jose" && item.id !== "elena") return [];
  const names = item.id === "jose" ? ["Informática", "Matemáticas", "Lenguaje"] : ["Informática", "Matemáticas"];
  return names.map((name, index) => {
    const groups: Record<string, string[]> = {};
    for (const year of ["2025", "2026"]) {
      groups[year] = coursesFor(item, year)
        .filter(row => hasSampleSubjects(item.id, year, row.id)).map(row => row.id);
    }
    return { id: "sample-" + index, name, groups };
  });
}

export function delegatedSubject(item: Institution) {
  return subjectsFor(item).find(subject =>
    subject.id === "sample-0" && subject.groups["2026"]?.includes("assigned"));
}

export function normalizeName(name: string) {
  return name.trim().replace(/\s+/g, " ").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export function withSubject(item: Institution, year: string, name: string, ids: string[], initial?: Subject): Institution {
  const catalog = subjectsFor(item);
  const cleaned = name.trim().replace(/\s+/g, " ");
  if (!normalizeName(cleaned)) throw new Error("Escribe el nombre de la materia.");
  if (catalog.some(entry => entry.id !== initial?.id && normalizeName(entry.name) === normalizeName(cleaned))) {
    throw new Error("Ya existe esta materia. Edita sus asignaciones en el listado.");
  }
  const courses = coursesFor(item, year);
  const inactive = initial?.groups[year]?.filter(id => courses.some(row => row.id === id && !row.active)) ?? [];
  const active = courses.filter(row => row.active && ids.includes(row.id)).map(row => row.id);
  const subject = {
    id: initial?.id ?? crypto.randomUUID(), name: cleaned,
    groups: { ...initial?.groups, [year]: [...active, ...inactive] },
  };
  return { ...item, subjects: initial ? catalog.map(entry => entry.id === subject.id ? subject : entry) : [...catalog, subject] };
}
