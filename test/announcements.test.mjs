import {test} from "node:test";
import assert from "node:assert/strict";
import {institutionPath} from "../src/modules/institutions/path.ts";
import {noticeUrl,prepareNotice,validAnnouncement} from "../src/modules/evaluation/noticeClient.ts";

const scope={id:"1".repeat(24),courseId:"2".repeat(24),ordinal:1,year:"2026"};
const classId="3".repeat(24),userId="4".repeat(24);
const draft={title:"Materiales",message:"Primera clase.\nTraer lápices."};
const preview={...draft,classId,ordinal:1,kind:"announcement",channels:["inbox"],pendingCount:0,
  activities:[],recipientCount:1,recipients:[{userId,courseId:scope.courseId,activityIds:[]}],
  exclusions:[],requestId:"a".repeat(32),stamp:"b".repeat(64)};

test("el paralelo de comunicados consulta estudiantes activos sin filtro de actividad",()=>{
  const params=new URL(noticeUrl(scope,classId,"announcement-recipients"),"https://example.org").searchParams;
  assert.equal(institutionPath("GET",params),"/institutions/"+scope.id+"/years/2026/classes/"+classId+
    "/gradebook/1/notice-recipients?kind=announcement&courseId="+scope.courseId);
  assert.equal(institutionPath("POST",params),null);
  params.append("activityId",classId);
  assert.equal(institutionPath("GET",params),null);
});
test("rechaza textos vacíos, longitudes excesivas y actividades antes de consultar",async t=>{
  const fetch=t.mock.method(globalThis,"fetch",()=>assert.fail());
  for(const patch of [{title:" "},{message:"\n"},{title:"x".repeat(161)},{message:"x".repeat(4001)}])
    await assert.rejects(prepareNotice(scope,classId,"",[userId],{...draft,...patch}));
  assert.ok(validAnnouncement({title:"t".repeat(160),message:"m".repeat(4000)}));
  await assert.rejects(prepareNotice(scope,classId,classId,[userId],draft));
  assert.equal(fetch.mock.callCount(),0);
});
test("la confirmación conserva el texto revisado y la entrega solo en bandeja",async t=>{
  const calls=[];
  t.mock.method(globalThis,"fetch",async (url,init)=>{
    calls.push(JSON.parse(init.body));
    return Response.json(url.includes("preview")?preview:{recipientCount:1,requestId:preview.requestId,pushRequested:false});
  });
  const review=await prepareNotice(scope,classId,"",[userId],{...draft,title:" Materiales "});
  assert.deepEqual(calls,[{...draft,kind:"announcement",courseId:scope.courseId,userIds:[userId],includePush:false}]);
  assert.equal(await review.confirm(),1);
  assert.deepEqual(calls[1],{...calls[0],confirmed:true,requestId:preview.requestId,stamp:preview.stamp});
});
test("bloquea cambios de texto, canales y referencias a calificaciones",async t=>{
  let result;
  t.mock.method(globalThis,"fetch",async ()=>Response.json(result));
  for(const patch of [{message:"Otro"},{title:"Otro"},{channels:["inbox","push"]},{pendingCount:1},{kind:"grades"}]){
    result={...preview,...patch};
    await assert.rejects(prepareNotice(scope,classId,"",[userId],draft));
  }
});

test("la simulación push requiere selección explícita y coincide con la confirmación",async t=>{
  const calls=[];
  t.mock.method(globalThis,"fetch",async (url,init)=>{
    calls.push(JSON.parse(init.body));
    return Response.json(url.includes("preview")?{...preview,channels:["inbox","push"]}:
      {requestId:preview.requestId,recipientCount:1,pushRequested:true});
  });
  const review=await prepareNotice(scope,classId,"",[userId],draft,true);
  assert.equal(await review.confirm(),1);
  assert.deepEqual(calls.map(c=>c.includePush),[true,true]);
});
