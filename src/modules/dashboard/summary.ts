import type { Course } from "../courses/catalog";
import { terms } from "../periods/calendar";
import type { WebRole } from "@/modules/auth/account";
import { columns, enabled, type Workspace } from "../evaluation/model";
import { noticeRecipients } from "../evaluation/Notices";

export function getSummary(role: WebRole, filters: { school: string; rows: Course[]; assignedCount: number; courses: number; term: string },
  current?: Pick<Workspace,"book" | "students">) {
  const index = terms.findIndex(label => label === filters.term);
  if (!filters.school || index < 0 || (role === "assistant" && !filters.courses)) return null;
  const students = filters.rows.reduce((sum, row) => sum + row.enrollment[index], 0);
  const tasks = current ? enabled(current.book).flatMap(c => columns(current.book,c)) : [];
  const pending = current?.students.reduce((n,p) => n + tasks.filter(t => !t.scores[p.id]).length,0) ?? 0;
  const notices = current ? noticeRecipients(current.book,current.students).length : 0;
  return { students, subjects: filters.assignedCount, groups: filters.courses, activities: tasks.length, pending, notices };
}
