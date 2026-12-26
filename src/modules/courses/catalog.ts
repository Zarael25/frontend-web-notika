import type { Institution } from "../institutions/registry";

export const levels = ["Inicial", "Primaria", "Secundaria"] as const;
export const shifts = ["Mañana", "Tarde", "Noche"] as const;
export type Course = {
  id: string;
  level: typeof levels[number];
  grade: number;
  group: string;
  shift: typeof shifts[number];
  active: boolean;
  enrollment: number[];
};

export function gradeLabel(course: Course) {
  return course.grade + ".º de " + course.level.toLowerCase();
}

export function validCourses(data: Record<string, Course[]>) {
  return data && typeof data === "object" && !Array.isArray(data) &&
    Object.entries(data).every(([year, rows]) => /^[1-9]\d{3}$/.test(year) && Array.isArray(rows) &&
      rows.every(row => row && typeof row.id === "string" && typeof row.active === "boolean" &&
        levels.includes(row.level) && shifts.includes(row.shift) && typeof row.group === "string" &&
        Number.isInteger(row.grade) && row.grade >= 1 && row.grade <= (row.level === "Inicial" ? 2 : 6) &&
        Array.isArray(row.enrollment) && row.enrollment.length === 3 && row.enrollment.every(Number.isInteger)));
}

function example(id: string, grade: number, group: string, shift: Course["shift"], enrollment: number[]): Course {
  return { id, grade, group, shift, level: "Secundaria", active: true, enrollment };
}

// Fictional enrollment totals per trimester, until the enrollment module is connected.
const samples: Record<string, Course[]> = {
  "jose-2026": [
    example("assigned", 5, "A", "Mañana", [32, 33, 32]),
    example("5b", 5, "B", "Mañana", [31, 31, 31]),
    example("4a", 4, "A", "Tarde", [31, 31, 31]),
    example("4b", 4, "B", "Tarde", [30, 31, 31]),
  ],
  "jose-2025": [
    example("5a", 5, "A", "Mañana", [31, 31, 31]),
    example("4a", 4, "A", "Tarde", [30, 31, 31]),
    example("4b", 4, "B", "Tarde", [30, 31, 30]),
  ],
  "elena-2026": [example("4a", 4, "A", "Mañana", [31, 32, 31]), example("4b", 4, "B", "Tarde", [31, 31, 31])],
  "elena-2025": [example("4a", 4, "A", "Mañana", [30, 31, 31])],
  "miguel-2026": [
    example("3a", 3, "A", "Mañana", [28, 28, 28]),
    example("4a", 4, "A", "Mañana", [29, 29, 29]),
    example("5a", 5, "A", "Tarde", [28, 28, 28]),
  ],
};

export function coursesFor(item: Institution, year: string): Course[] {
  return item.groupsByYear?.[year] ?? samples[item.id + "-" + year] ?? [];
}

export function hasSampleSubjects(school: string, year: string, courseId?: string) {
  return samples[school + "-" + year]?.some(row => row.id === courseId) ?? false;
}

export function withCourse(item: Institution, year: string, course: Course): Institution {
  const rows = coursesFor(item, year);
  if (rows.some(row => row.id !== course.id && row.grade === course.grade && row.level === course.level &&
      row.group === course.group && row.shift === course.shift)) {
    throw new Error("Ya existe este curso, paralelo y turno en la gestión. Revisa también los inactivos.");
  }
  const next = rows.some(row => row.id === course.id)
    ? rows.map(row => row.id === course.id ? course : row)
    : [...rows, course];
  return { ...item, groupsByYear: { ...item.groupsByYear, [year]: next },
    courses: year === "2026" ? next.filter(row => row.active).length : item.courses };
}
