import {test} from "node:test";
import assert from "node:assert/strict";
import {institutionPath} from "../src/modules/institutions/path.ts";
import {listSubjects,saveSubject,toggleSubject,SubjectConflict,isColor} from "../src/modules/subjects/api.ts";
import {normalizeName} from "../src/modules/subjects/catalog.ts";

const id="1".repeat(24), subject="2".repeat(24);
const row={institutionId:id,id:subject,name:"Diseño Gráfico",color:"#1234AB",revision:1,active:true};

test("catalog routes only accept a school and subject within the same resource",()=>{
  const path=(method,params)=>institutionPath(method,new URLSearchParams({id,resource:"subjects",...params}));
  assert.equal(path("POST",{}),"/institutions/"+id+"/subjects");
  assert.equal(path("PATCH",{subject}),"/institutions/"+id+"/subjects/"+subject+"/status");
  for (const item of [{subject:"bad"},{teacher:id},{course:id},{year:"2026"},{resource:"teachers",subject}])
    assert.equal(path("GET",item),null);
  assert.equal(path("PUT",{}),null);
  assert.equal(path("POST",{subject}),null);
});
test("subject validation supports custom hex colors and normalized name matching",()=>{
  assert.equal(normalizeName("  Diseño   Gráfico "),normalizeName("DISEÑO GRAFICO"));
  for(const color of ["#000000","#FFFFFF","#aB35Cd"]) assert.equal(isColor(color),true);
  for(const color of ["#abc","","#00000g","#abcdef00","blue"]) assert.equal(isColor(color),false);
});
test("writes keep assignments and send only catalog fields",async t=>{
  const calls=[];
  const groups={2026:["3".repeat(24)]};
  t.mock.method(globalThis,"fetch",async (url,init)=>{
    calls.push([init.method,init.body && JSON.parse(init.body)]);
    if(calls.length===4) return new Response(null,{status:409});
    return Response.json(init.method==="GET"?[{...row,groups}]:row);
  });
  const [subject]=await listSubjects(id);
  assert.deepEqual((await saveSubject(id," Diseño  Gráfico ","#1234ab",subject)).groups,groups);
  await toggleSubject(subject);
  assert.deepEqual(calls,[["GET",undefined],["PUT",{name:row.name,color:row.color,revision:1}],
    ["PATCH",{active:false,revision:1}]]);
  await assert.rejects(saveSubject(id,row.name,row.color),SubjectConflict);
});
