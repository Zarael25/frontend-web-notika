import {test} from "node:test";
import assert from "node:assert/strict";
import {institutionPath} from "../src/modules/institutions/path.ts";
import {loadHistory,retryHistory,StaleNotice} from "../src/modules/evaluation/noticeClient.ts";

const scope={id:"1".repeat(24),year:"2026",ordinal:2,courseId:"2".repeat(24)};
const context={scope,classId:"3".repeat(24),kind:"grades"};
const base="/institutions/"+scope.id+"/years/2026/classes/"+context.classId+"/gradebook/2/";
const batch={batchId:"4".repeat(24),stamp:"a".repeat(64),recipients:[{retryPush:true,retryInbox:false}]};
test("historial separado por paralelo y tipo, sin otros parámetros",async t=>{
  for(const kind of ["announcement","grades"]){
    const mock=t.mock.method(globalThis,"fetch",async (url,init)=>{
      const query=new URL(url,"https://example.org").searchParams;
      assert.equal(init.cache,"no-store");
      assert.equal(institutionPath("GET",query),base+"notice-history?kind="+kind+"&courseId="+scope.courseId);
      assert.equal(institutionPath("POST",query),null);
      query.append("courseId",scope.courseId);
      assert.equal(institutionPath("GET",query),null);
      return Response.json({classId:context.classId,kind,ordinal:2,courseId:scope.courseId,history:[batch]});
    });
    assert.deepEqual(await loadHistory({...context,kind},new AbortController().signal),[batch]);
    mock.mock.restore();
  }
});
test("no muestra resultados de otro paralelo ni reintenta entregas terminadas",async t=>{
  const mock=t.mock.method(globalThis,"fetch",async ()=>Response.json({classId:context.classId,kind:"grades",
    ordinal:2,courseId:"5".repeat(24),history:[batch]}));
  await assert.rejects(loadHistory(context,new AbortController().signal));
  await assert.rejects(retryHistory(context,{...batch,recipients:[{retryInbox:false,retryPush:false}]}),StaleNotice);
  assert.equal(mock.mock.callCount(),1);
});
test("el reintento requiere el sello del lote, respeta el filtro y no reenvía automáticamente",async t=>{
  const mock=t.mock.method(globalThis,"fetch",async (url,init)=>{
    const query=new URL(url,"https://example.org").searchParams;
    assert.equal(institutionPath("POST",query),base+"notice-retry");
    assert.equal(institutionPath("GET",query),null);
    assert.equal(init.headers["X-Notika-Client"],"web");
    assert.deepEqual(JSON.parse(init.body),{confirmed:true,courseId:scope.courseId,kind:context.kind,
      batchId:batch.batchId,stamp:batch.stamp});
    return new Response(null,{status:409});
  });
  await assert.rejects(retryHistory(context,batch),StaleNotice);
  assert.equal(mock.mock.callCount(),1);
});
