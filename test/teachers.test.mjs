import {test} from "node:test";
import assert from "node:assert/strict";
import {institutionPath} from "../src/modules/institutions/path.ts";
import {ChangedTeacher,listTeachers,saveTeacher,toggleTeacher} from "../src/modules/teachers/api.ts";

const id="1".repeat(24), teacher="2".repeat(24);
const row={institutionId:id,id:teacher,displayName:"Docente Ejemplo",revision:1,active:true};
test("teacher paths have no course or year and cannot change a different resource",()=>{
  const path=(method,params)=>institutionPath(method,new URLSearchParams({id,resource:"teachers",...params}));
  assert.equal(path("GET",{}),"/institutions/"+id+"/teachers");
  assert.equal(path("PATCH",{teacher}),"/institutions/"+id+"/teachers/"+teacher+"/status");
  for(const values of [{teacher:"bad"},{year:"2026"},{course:id},{resource:"courses",year:"2026",teacher}])
    assert.equal(path("GET",values),null);
  assert.equal(path("POST",{teacher}),null);
  assert.equal(path("PUT",{}),null);
  assert.equal(path("PATCH",{}),null);
});

test("teacher requests send only the permitted fields and surface stale revisions",async t=>{
  const calls=[];
  t.mock.method(globalThis,"fetch",async (url,options)=>{
    calls.push([options.method,options.body && JSON.parse(options.body)]);
    if(calls.length===5) return new Response(null,{status:409});
    return Response.json(options.method==="GET"?[row]:row);
  });
  assert.deepEqual(await listTeachers(id),[row]);
  await saveTeacher(id," Docente   Ejemplo ");
  await saveTeacher(id,"Nombre revisado",row);
  await toggleTeacher(row);
  assert.deepEqual(calls,[["GET",undefined],["POST",{displayName:row.displayName}],
    ["PUT",{displayName:"Nombre revisado",revision:1}],["PATCH",{active:false,revision:1}]]);
  await assert.rejects(toggleTeacher(row),ChangedTeacher);
});

test("a directory cannot display data returned for another school",async t=>{
  t.mock.method(globalThis,"fetch",async()=>Response.json([row]));
  await assert.rejects(listTeachers(teacher),/verificar/);
});
