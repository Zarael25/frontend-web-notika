import {test} from 'node:test';
import assert from 'node:assert/strict';
import {institutionPath} from '../src/modules/institutions/path.ts';
import {listAnnual,saveAnnual,transferGroup} from '../src/modules/enrollments/api.ts';

const school='1'.repeat(24),course='2'.repeat(24),other='3'.repeat(24);
const student={studentId:'4'.repeat(24),revision:0,active:false,displayName:'Vega Ana',studentCode:'EST-100',transfers:[]};
const enrolled={...student,revision:1,courseId:course,enrollmentId:'5'.repeat(24),listNumber:1};
const payload={institutionId:school,academicYear:2026,students:[student]};
test('annual proxy restricts paths, scope and methods',()=>{
  const path=(method,extra)=>institutionPath(method,new URLSearchParams({id:school,year:'2026',resource:'enrollments',...extra}));
  const base='/institutions/'+school+'/years/2026/enrollments';
  assert.equal(path('GET'),base);
  assert.equal(path('POST'),base);
  assert.equal(path('POST',{resource:'transfer'}),base+'/transfer');
  assert.equal(path('GET',{resource:'transfer'}),null);
  assert.equal(path('POST',{resource:'group-transfer'}),base+'/group-transfer');
  assert.equal(path('GET',{resource:'group-transfer'}),null);
  assert.equal(path('PATCH'),null);
  for(const extra of [{year:'bad'},{id:''},{course},{student:school},{classId:other}]) assert.equal(path('POST',extra),null);
});

test('annual assignments require a distinct destination, explicit confirmation and current source revision',async t=>{
  const calls=[];
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(options.headers['X-Notika-Client'],'web');
    const body=options.body && JSON.parse(options.body);
    calls.push([new URL(url,'http://localhost').searchParams.get('resource'),body]);
    return Response.json(body?{...payload,students:[{...enrolled,courseId:body.courseId}]}:payload);
  });
  assert.deepEqual(await listAnnual(school,'2026'),[student]);
  await saveAnnual(school,'2026',student,course,false);
  await assert.rejects(saveAnnual(school,'2026',enrolled,course,true));
  await assert.rejects(saveAnnual(school,'2026',enrolled,other,false));
  await saveAnnual(school,'2026',enrolled,other,true);
  assert.deepEqual(calls,[['enrollments',undefined],['enrollments',{studentId:student.studentId,courseId:course}],
    ['transfer',{studentId:student.studentId,courseId:other,fromEnrollmentId:enrolled.enrollmentId,revision:1,confirmed:true}]]);
});

test('annual client rejects wrong year, repeated students and stale changes',async t=>{
  let data=payload;
  t.mock.method(globalThis,'fetch',async()=>data?Response.json(data):new Response(null,{status:409}));
  await assert.rejects(listAnnual(school,'2027'));
  data={...payload,students:[student,student]};
  await assert.rejects(listAnnual(school,'2026'));
  data=null;
  await assert.rejects(saveAnnual(school,'2026',enrolled,other,true),/cambió/);
});

test('group transfers confirm all selected sources in one request',async t=>{
  const rows=[enrolled,{...enrolled,studentId:'6'.repeat(24),enrollmentId:'7'.repeat(24)}];
  const mock=t.mock.method(globalThis,'fetch',async()=>Response.json({...payload,students:rows.map(s=>({...s,courseId:other}))}));
  await assert.rejects(transferGroup(school,'2026',rows,other,false));
  await assert.rejects(transferGroup(school,'2026',rows,course,true));
  await transferGroup(school,'2026',rows,other,true);
  assert.equal(mock.mock.calls.length,1);
  const [url,options]=mock.mock.calls[0].arguments;
  assert.match(url,/group-transfer/);
  assert.deepEqual(JSON.parse(options.body).students,rows.map(s=>({studentId:s.studentId,revision:1,fromEnrollmentId:s.enrollmentId})));
});
