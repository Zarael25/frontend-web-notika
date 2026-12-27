import { test } from "node:test";
import assert from "node:assert/strict";
import { institutionPath } from "../src/modules/institutions/path.ts";
import { listCourses, saveCourse } from "../src/modules/courses/api.ts";

const school = "1".repeat(24), id = "2".repeat(24), year = "2026";
const base = "/institutions/" + school + "/years/2026/courses";
const fields = { grade: 3, group: " a ", level: "Secundaria", shift: "Mañana" };
const row = { id, institutionId: school, academicYear: 2026, level: "secondary",
  shift: "morning", section: "A", grade: 3, active: true, enrollmentCount: 7 };

test("route scopes courses and preserves institution and calendar routes", () => {
  const path = (method, params) => institutionPath(method, new URLSearchParams(params));
  const params = { id: school, year, resource: "courses" };
  assert.equal(path("GET", {}), "/institutions");
  assert.equal(path("POST", { id: school, resource: "years" }), "/institutions/" + school + "/years");
  assert.equal(path("PUT", { id: school, resource: "current-period" }), "/institutions/" + school + "/current-period");
  assert.equal(path("GET", { ...params, course: id }), base + "/" + id);
  for (const method of ["PUT", "PATCH"]) assert.equal(path(method, params), null);
  assert.equal(path("POST", { ...params, course: id }), null);
  assert.equal(path("GET", { ...params, year: "20/6" }), null);
  assert.equal(path("GET", { ...params, course: "../other" }), null);
  assert.equal(path("PATCH", { id: school }), null);
});

test("list, register, edit and toggle use API identifiers and annual counts", async t => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const {method, body, headers} = options;
    calls.push([method, institutionPath(method, new URL(url, "http://localhost").searchParams),
      body && JSON.parse(body), headers["X-Notika-Client"]]);
    return Response.json(method === "GET" ? [row] : { ...row, ...JSON.parse(body) });
  });
  const [course] = await listCourses(school, year);
  assert.deepEqual(course, { ...fields, group: "A", enrollmentCount: 7, active: true, id });
  assert.equal((await saveCourse(school, year, fields)).id, id);
  const edited = await saveCourse(school, year, { ...fields, grade: 2, level: "Inicial", shift: "Noche" }, id);
  assert.equal(edited.shift, "Noche");
  for (const active of [false, true]) assert.equal((await saveCourse(school, year, {active}, id)).active, active);
  assert.deepEqual(calls, [
    ["GET",base,undefined,"web"],
    ["POST",base,{level:"secondary",grade:3,section:"A",shift:"morning"},"web"],
    ["PUT",base+"/"+id,{level:"initial",grade:2,section:"A",shift:"night"},"web"],
    ...[false,true].map(active=>["PATCH",base+"/"+id+"/status",{active},"web"]),
  ]);
});

test("empty directory, invalid scope and conflicts are distinct", async t => {
  const responses = [Response.json([]), Response.json([row]), new Response(null,{status:409}), new Response(null,{status:403})];
  t.mock.method(globalThis, "fetch", async () => responses.shift());
  assert.deepEqual(await listCourses(school, year), []);
  await assert.rejects(listCourses(school,"2027"), /gestión/);
  await assert.rejects(saveCourse(school,year,fields), /inactivos/);
  await assert.rejects(saveCourse(school,year,{active:false},id), /permiso/);
});
