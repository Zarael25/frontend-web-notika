import {test} from "node:test";
import assert from "node:assert/strict";
import {changeSelection, visibleFields} from "../src/modules/navigation/academicFields.ts";

const context = {
  schoolId: "school", signature: "current", year: "Gestión 2026", term: "T2",
  grade: "3.º de secundaria", group: "Paralelo A · Mañana", subject: "Arte",
};

test("annual views never include a trimester, even with active courses", () => {
  for (const hasCourses of [false,true]) assert.deepEqual(visibleFields(false,hasCourses),["year"]);
});
test("class views retain the term and only offer course filters with active courses", () => {
  assert.deepEqual(visibleFields(true,false),["year","term"]);
  assert.deepEqual(visibleFields(true,true),["year","term","grade","group","subject"]);
});
test("school and year changes discard dependent selections and honor the selected term", () => {
  assert.deepEqual(changeSelection(context,"schoolId","other"),{schoolId:"other"});
  assert.deepEqual(changeSelection(context,"year","Gestión 2025","T3"),{
    schoolId:"school", signature:"current", year:"Gestión 2025", term:"T3",
  });
});
test("term changes retain the course and parallel, while course changes clear stale assignments", () => {
  assert.deepEqual(changeSelection(context,"term","T1"),{...context,term:"T1"});
  const next = changeSelection(context,"grade","4.º de primaria");
  assert.equal(next.group,undefined);
  assert.equal(next.subject,undefined);
  assert.equal(next.term,"T2");
  const evening = changeSelection(context,"group","Paralelo B · Noche");
  assert.equal(evening.subject,undefined);
  assert.equal(evening.grade,context.grade);
});
