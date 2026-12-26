import { columns, enabled, invalid, type Activity, type Book, type Workspace } from "./model";

function snapshot(task: Activity, id: string) {
  return JSON.stringify([task.name,task.code,task.max,task.category,task.date,task.source,
    task.original?.[id],task.scores[id],task.reasons?.[id],task.manual?.[id],task.published?.scores[id]]);
}

// Drop stale approvals on every edit, even if a later edit restores the same number.
export function checkApprovals(book: Book): Book {
  if (!book.approvals) return book;
  const tasks = enabled(book).flatMap(c => columns(book,c));
  const approvals = Object.fromEntries(Object.entries(book.approvals).filter(([key, revision]) => {
    const [activity,student] = JSON.parse(key);
    const task = tasks.find(t => t.id === activity);
    return task && snapshot(task,student) === revision;
  }));
  return { ...book, approvals };
}

export function reviewRows(book: Book, students: Workspace["students"]) {
  const tasks = enabled(book).flatMap(c => columns(book,c));
  return tasks.flatMap(task => students.flatMap(person => {
    const previous = task.published?.scores[person.id] || "";
    const value = task.scores[person.id] || "";
    if (previous === value) return [];
    const reason = task.reasons?.[person.id]?.trim();
    const issue = !value || invalid(value,task.max) ? "Revisar valor" :
      task.published && task.published.max !== task.max ? "Revisar escala" :
      previous && task.manual?.[person.id] && !reason ? "Falta motivo" : "";
    const id = JSON.stringify([task.id,person.id]);
    const revision = snapshot(task,person.id);
    const approved = !issue && book.approvals?.[id] === revision;
    return [{ id, revision, approved, task, person, previous, value, reason, issue }];
  }));
}
