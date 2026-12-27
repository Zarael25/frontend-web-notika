export type AcademicField = "year" | "term" | "grade" | "group" | "subject";

export function visibleFields(classroom: boolean, hasCourses: boolean): readonly AcademicField[] {
  if (!classroom) return ["year"];
  return hasCourses ? ["year", "term", "grade", "group", "subject"] : ["year", "term"];
}

export function changeSelection(values: Record<string, string>, name: AcademicField | "schoolId",
  value: string, selectedTerm?: string): Record<string, string> {
  if (name === "schoolId") return { schoolId: value };
  const next = { ...values, [name]: value };
  if (name === "year") {
    next.term = selectedTerm ?? "";
    delete next.grade;
  }
  if (name === "year" || name === "grade") delete next.group;
  if (name === "year" || name === "grade" || name === "group") delete next.subject;
  return next;
}
