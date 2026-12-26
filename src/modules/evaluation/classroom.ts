import { demoCode } from "../students/directory";
import type { Activity, Workspace } from "./model";

type State = "new" | "updated" | "same" | "protected" | "skip";
export const labels = { new: "Nueva", updated: "Cambio", same: "Sin cambios", protected: "Ajuste protegido", skip: "Omitida" };
export const tones = { new: "ok", updated: "draft", same: "off", protected: "draft", skip: "error" };

// Fixed incoming sample, independent of edits to the gradebook or previous imports.
function incoming(task: Activity, index: number) {
  if (index % 12 === 3) return { value: "", issue: "Sin entrega" };
  if (index % 12 === 4) return { value: "", issue: "Borrador de Classroom" };
  if (index % 12 === 5) return { value: "", issue: "Sin vínculo confirmado" };
  if (task.published && task.max !== task.published.max) return { value: "", issue: "Revisar escala" };
  const percent = index === 0 ? 95 : index === 1 ? (task.code === "TP01" ? 62 : 73) :
    index === 6 ? 0 : 60 + (index * 13) % 41;
  return { value: String(Math.round(task.max * percent) / 100), issue: "" };
}


export function classroomRows(task: Activity, students: Workspace["students"]) {
  return students.map((person, index) => {
    const { value, issue } = incoming(task,index);
    const original = task.original?.[person.id] ?? "";
    const current = task.scores[person.id] ?? "";
    const manual = task.manual?.[person.id] ?? (!!current && current !== original);
    const state: State = issue ? "skip" : manual && current !== value ? "protected" :
      original === value ? "same" : original ? "updated" : "new";
    return { task, person, value, original, current, manual, state, issue, code: demoCode(person.id) };
  });
}
