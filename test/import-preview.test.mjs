import {test} from 'node:test';
import assert from 'node:assert/strict';
import {institutionPath} from '../src/modules/institutions/path.ts';
import {confirmImport,previewImport} from '../src/modules/students/preview.ts';

const id='1'.repeat(24),year='2026',course={id:'2'.repeat(24),active:true,grade:3,group:'A'};
const row=(index,identityNumber=String(index))=>({row:index,identityNumber,displayName:'Alumno '+index,
  hasSingleSurname:false,active:true});
const sheet={title:'Curso: 3ro A',name:'A',rows:[row(3,'0012'),row(4),row(5,'0012'),row(6),row(8)],
  invalid:[{row:7,identityNumber:'4',message:'Falta el nombre.'}]};
const extra={title:'Curso: 3ro B',name:'B',rows:[row(3,'6')],invalid:[]};
const make=(results)=>({institutionId:id,academicYear:2026,courseId:course.id,results});

test('preview path only accepts scoped POST requests',()=>{
  const path=(method,params)=>institutionPath(method,new URLSearchParams({id,year,resource:'enrollment-preview',...params}));
  assert.equal(path('POST'),'/institutions/'+id+'/years/2026/enrollments/preview');
  for(const method of ['GET','PUT','PATCH']) assert.equal(path(method),null);
  for(const bad of [{year:'bad'},{id:'bad'},{student:id},{course:id},{identityNumber:'0012'}])
    assert.equal(path('POST',bad),null);
});

test('preview counts every row once, identifies repeated identities across sheets and omits them from requests',async t=>{
  const mock=t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(options.cache,'no-store');
    assert.equal(options.method,'POST');
    assert.equal(options.headers['X-Notika-Client'],'web');
    assert.doesNotMatch(url,/0012|identityNumber/);
    assert.deepEqual(JSON.parse(options.body),{courseId:course.id,rows:[row(8)]});
    return Response.json(make([{row:8,status:'enrolled',studentCode:'EST-1',differences:['active']}]));
  });
  const result=await previewImport(id,year,course,[sheet,extra],sheet);
  assert.deepEqual(result.map(x=>x.status),['duplicate','duplicate','duplicate','duplicate','invalid','enrolled']);
  assert.match(result[3].message,/B · fila 3/);
  assert.equal(result[4].message,'Falta el nombre.');
  assert.deepEqual(result[5].differences,['active']);
  await assert.rejects(previewImport(id,year,course,[extra],extra));
  await assert.rejects(previewImport(id,year,{...course,active:false},[sheet],sheet));
  assert.equal(mock.mock.calls.length,1);
});

test('preview separates batches and refuses stale responses',async t=>{
  const many={...sheet,invalid:[],rows:Array.from({length:51},(_,i)=>row(i+3))};
  let wrong=false;
  const mock=t.mock.method(globalThis,'fetch',async(url,options)=>{
    const {rows}=JSON.parse(options.body);
    assert.ok(rows.length<=50);
    const response=make(rows.map(r=>({row:r.row,status:'new'})));
    if(wrong) response.courseId=id;
    return Response.json(response);
  });
  const result=await previewImport(id,year,course,[many],many);
  assert.equal(result.length,51);
  assert.equal(mock.mock.calls.length,2);
  wrong=true;
  await assert.rejects(previewImport(id,year,course,[many],many),/destino/);
});

test('confirmation skips blocked rows, isolates conflicts and stops on uncertain writes',async t=>{
  const params=new URLSearchParams({id,year,resource:'enrollment-confirm'});
  assert.equal(institutionPath('POST',params),'/institutions/'+id+'/years/2026/enrollments/confirm');
  assert.equal(institutionPath('GET',params),null);
  const sent=[],reports=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    const body=JSON.parse(options.body);
    sent.push(body);
    if(body.row===4) return new Response(null,{status:409});
    if(body.row===6) throw new TypeError();
    return Response.json({...body,studentCode:'EST-1'});
  });
  const lines=['new','existing','transfer','new','new','enrolled','invalid','duplicate','conflict']
    .map((status,i)=>({row:i+3,entry:row(i+3),status,...(status==='new'?{}:{studentCode:'EST-1',revision:1}),
      ...(status==='transfer'?{fromCourseId:id}:{})}));
  await confirmImport(id,year,course.id,[...lines.slice(5),...lines.slice(0,5)],(n,r)=>reports.push([n,r.saved]));
  assert.deepEqual(reports,[[3,true],[4,false],[5,true],[6,false]]);
  assert.equal(sent[2].confirmTransfer,true);
  assert.equal(sent[2].fromCourseId,id);
  assert.ok(sent.every(x=>x.confirmed && !('password' in x)));
});
