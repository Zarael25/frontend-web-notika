import type { Student } from "../students/directory";

export type Category = { id: string; name: string; max: number; active: boolean };
export type Scores = Record<string, string>;
export type Version = { revisions?: Record<string, number>; name: string; code: string; category: string; max: number; scores: Scores };
export type Activity = Version & {
  id: string; date: string; active: boolean; source: string; original?: Scores; manual?: Record<string, boolean>; reasons?: Scores; published?: Version;
};
export type Average = { max: number; scores: Scores };
export type Decision = {
  student: string; code: string; previous: string; value: string; reason: string;
  time: string; action: "Aprobado" | "Rechazado"; original?: string;
};
export type Notice = {
  title: string; body: string; push: boolean; time: string; recipients: string[];
  versions: string[]; activity?: string;
};
export type ReportFilters = { category: string; query: string; mode: "grades" | "averages" | "missing" };
export type AuditChange = {
  action: string; status: string; activity: string; student?: string; before?: string; after?: string;
  reason?: string; original?: string; visible?: string; edit?: string;
};
export type AuditEntry = AuditChange & {
  id: string; author: "admin" | "assistant"; time: string; scope: string;
};
export type Book = { audit?: AuditEntry[]; reportFilters?: ReportFilters; notices?: Notice[]; approvals?: Scores; decisions?: Decision[]; categories: Category[]; activities: Activity[]; averages: Record<string, Average> };
export type Target = { key: string; label: string; book: Book };
export type Workspace = {
  keyId: string;
  book: Book; students: Student[]; targets: Target[]; history: Target[];
  update: (changes: Record<string, Book>, events?: AuditChange[]) => void;
};

export const format = (value: number) => value.toLocaleString("es-BO", { maximumFractionDigits: 2 });
export const numeric = (value: string) => Number(value.replace(",", "."));
export const enabled = (book: Book) => book.categories.filter(c => c.active);
export const columns = (book: Book, category: Category) =>
  book.activities.filter(task => task.active && task.category === category.id);
export const maximum = (categories: Category[]) => categories.reduce((sum, category) => sum + category.max, 0);
export const invalid = (value: string, max: number) =>
  !!value && (!/^\d+(?:[.,]\d+)?$/.test(value) || numeric(value) > max);
export const valid = (task: Activity) => Object.values(task.scores).every(value => !invalid(value, task.max));
export const changed = (task: Activity) => {
  const old = task.published;
  return !old || old.max !== task.max || old.name !== task.name || old.category !== task.category ||
    old.code !== task.code || Object.keys({...old.scores, ...task.scores}).some(id => (old.scores[id] ?? "") !== (task.scores[id] ?? ""));
};

// Provisional example only. A pending or invalid grade leaves the average incomplete.
export function average(tasks: Version[], student: string, max: number) {
  if (!tasks.length || tasks.some(task => !task.scores[student] || invalid(task.scores[student], task.max))) return null;
  return tasks.reduce((sum, task) => sum + numeric(task.scores[student]) / task.max, 0) * max / tasks.length;
}

export function demoBook(year: string, term: number, students: Student[], seed: boolean): Book {
  const categories = [
    { id: "tp", name: "Prácticos", max: 40, active: true },
    { id: "ex", name: "Exámenes", max: year === "2025" ? 40 : 45, active: true },
  ];
  const names = ["Trabajo práctico 1", "Trabajo práctico 2", "Proyecto de aula", "Examen escrito", "Examen de unidad"];
  const activities = seed ? names.map((name, index): Activity => {
    const code = ["TP01", "TP02", "TP03", "EX01", "EX02"][index];
    const scores: Scores = {};
    students.forEach((student, row) => {
      if (index < 2 || (row + index) % 7 !== 0) {
        scores[student.id] = String(row ? 55 + ((row * 7 + index * 11 + term) % 46) : [80, 90, 100, 80, 100][index]);
      }
    });
    const version = { code, name, category: index < 3 ? "tp" : "ex", max: 100, scores };
    const month = String(2 + term * 3 + Math.floor(index / 2)).padStart(2, "0");
    return { ...version, id: code, date: year + "-" + month + (index % 2 ? "-22" : "-10"),
      original: index < 2 ? { ...scores } : undefined,
      source: index < 2 ? "Classroom" : "Manual", active: true, published: index < 2 ? { ...version, scores: { ...scores } } : undefined };
  }) : [];
  return { categories, activities, averages: {} };
}
