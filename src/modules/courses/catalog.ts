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
  enrollmentCount: number;
};

export function gradeLabel(course: Course) {
  return course.grade + ".º de " + course.level.toLowerCase();
}

export function coursesFor(item: Institution, year: string): Course[] {
  return item.groupsByYear?.[year] ?? [];
}
