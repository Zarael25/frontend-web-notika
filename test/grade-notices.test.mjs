import {test} from "node:test";
import assert from "node:assert/strict";
import {institutionPath} from "../src/modules/institutions/path.ts";
import {noticeUrl,canSendNotice,directoryError,filterPeople,prepareNotice,StaleNotice} from "../src/modules/evaluation/noticeClient.ts";

const scope={id:"a".repeat(24),year:"2026",courseId:"b".repeat(24),subjectId:"c".repeat(24),ordinal:2};
const classId="d".repeat(24),activity="e".repeat(24),userId="1".repeat(24),other="2".repeat(24);
const person={userId,displayName:"López Ana",studentCode:"EST-001",activityIds:[activity],courseId:scope.courseId};
const preview={kind:"grades",classId,ordinal:2,channels:["inbox"],recipientCount:1,recipients:[person],
  exclusions:[],stamp:"3".repeat(64),requestId:"4".repeat(32)};
test("permite solo la consulta de pendientes por paralelo y los dos POST delimitados",()=>{
  const base="/institutions/"+scope.id+"/years/2026/classes/"+classId+"/gradebook/2/";
  for(const name of ["notice-recipients","notice-preview","notice-confirm"]){
    const query=new URL(noticeUrl(scope,classId,name),"https://example.org").searchParams;
    const get=name==="notice-recipients";
    assert.equal(institutionPath(get?"GET":"POST",query),base+name+(get?"?kind=grades&courseId="+scope.courseId:""));
    assert.equal(institutionPath(get?"POST":"GET",query),null);
    for(const [key,value] of [["ordinal","4"],["classId","x"],["courseId",""],["kind","announcement"]]){
      const bad=new URLSearchParams(query);
      bad.set(key,value);
      assert.equal(institutionPath(get?"GET":"POST",bad),null);
    }
  }
});
test("filtra por actividad y por nombre sin tildes o código",()=>{
  assert.deepEqual(filterPeople([person],activity,"lopez"),[person]);
  assert.deepEqual(filterPeople([person],"","est-001"),[person]);
  assert.deepEqual(filterPeople([person],"otra","Ana"),[]);
});
test("previsualizar conserva la selección y reintentar reutiliza exactamente la confirmación",async t=>{
  const bodies=[];
  t.mock.method(globalThis,"fetch",async (url,init)=>{
    assert.equal(init.headers["X-Notika-Client"],"web");
    bodies.push(JSON.parse(init.body));
    if(url.includes("notice-preview"))return Response.json({...preview,exclusions:[{userId:other,reason:"ineligible"}]});
    if(bodies.length===2)throw new Error("desconexión");
    return Response.json({requestId:preview.requestId,pushRequested:false,recipientCount:1,replayed:true});
  });
  const selected=[userId,other,userId];
  const review=await prepareNotice(scope,classId,activity,selected);
  assert.deepEqual(selected,[userId,other,userId]);
  assert.deepEqual(bodies,[{kind:"grades",includePush:false,courseId:scope.courseId,activityId:activity,userIds:[userId,other]}]);
  await assert.rejects(review.confirm);
  assert.equal(await review.confirm(),1);
  assert.deepEqual(bodies[1],{...bodies[0],confirmed:true,requestId:preview.requestId,stamp:preview.stamp});
  assert.deepEqual(bodies[1],bodies[2]);
});
test("rechaza destinatarios ajenos, vistas vacías y confirmaciones caducadas",async t=>{
  let result=preview;
  t.mock.method(globalThis,"fetch",async url=>url.includes("confirm")?new Response(null,{status:409}):Response.json(result));
  await assert.rejects(prepareNotice(scope,classId,"",[other]));
  const review=await prepareNotice(scope,classId,"",[userId]);
  await assert.rejects(review.confirm,StaleNotice);
  result={...preview,recipients:[],recipientCount:0,exclusions:[{userId}]};
  const empty=await prepareNotice(scope,classId,"",[userId]);
  await assert.rejects(empty.confirm,StaleNotice);
});

test("consulta futura sin envío y mensajes para problemas de acceso",()=>{
  assert.equal(canSendNotice({ordinal:3,currentOrdinal:1}),false);
  assert.equal(canSendNotice({ordinal:1,currentOrdinal:1}),true);
  assert.equal(canSendNotice({ordinal:2,currentOrdinal:3}),true);
  assert.equal(canSendNotice({ordinal:3}),false);
  assert.match(directoryError(404),/trimestre/);
  assert.match(directoryError(403),/administrador/);
});
