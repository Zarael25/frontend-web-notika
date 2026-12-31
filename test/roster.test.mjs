import {test} from 'node:test';
import assert from 'node:assert/strict';
import {institutionPath} from '../src/modules/institutions/path.ts';
import {loadRoster} from '../src/modules/subjects/roster.ts';

const id='1'.repeat(24), classId='2'.repeat(24), course='3'.repeat(24);
test('rosters require an explicit class, course, school and year and allow reads only',()=>{
  const path=(method,params={})=>institutionPath(method,new URLSearchParams({
    resource:'roster',id,year:'2026',classId,course,...params}));
  assert.equal(path('GET'),'/institutions/'+id+'/years/2026/classes/'+classId+'/courses/'+course+'/roster');
  for(const params of [{course:'bad'},{classId:''},{year:''},{subject:id},{teacher:id}]) assert.equal(path('GET',params),null);
  assert.equal(path('POST'),null);
});

test('reject mismatched parallels and out-of-scope rows in delegated lists',async t=>{
  const body={institutionId:id,classId,academicYear:2026,courseId:course,enrolledOnly:true,students:[]};
  t.mock.method(globalThis,'fetch',async()=>Response.json(body));
  assert.deepEqual((await loadRoster(id,2026,classId,course)).students,[]);
  await assert.rejects(loadRoster(id,2026,classId,id),/verificar/);
  body.students.push({studentCode:'EST-000001',displayName:'Prueba',status:'alternative'});
  await assert.rejects(loadRoster(id,2026,classId,course),/verificar/);
  body.students[0].status='enrolled';
  assert.equal((await loadRoster(id,2026,classId,course)).students.length,1);
});

test('registration posts the confirmed enrollment to its class and parallel',async t=>{
  const params=new URLSearchParams({resource:'registrations',id,year:'2026',classId,course});
  assert.equal(institutionPath('POST',params),'/institutions/'+id+'/years/2026/classes/'+classId+'/courses/'+course+'/registrations');
  assert.equal(institutionPath('GET',params),null);
  const input={enrollmentId:'4'.repeat(24),revision:2,action:'withdraw',confirmed:true};
  const mock=t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:409}));
  await assert.rejects(loadRoster(id,2026,classId,course,input),/alternativas/);
  const [url,options]=mock.mock.calls[0].arguments;
  assert.match(url,/resource=registrations/);
  assert.equal(options.method,'POST');
  assert.equal(options.headers['X-Notika-Client'],'web');
  assert.deepEqual(JSON.parse(options.body),input);
});

test('selected students share one confirmed request scoped to the active parallel',async t=>{
  const students=[id,classId].map((enrollmentId,revision)=>({enrollmentId,revision}));
  const input={students,confirmed:true};
  const mock=t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:409}));
  await assert.rejects(loadRoster(id,2026,classId,course,input),/selecci/);
  assert.equal(mock.mock.calls.length,1);
  const [url,options]=mock.mock.calls[0].arguments;
  const params=new URL(url,'http://localhost').searchParams;
  assert.equal(institutionPath('POST',params),'/institutions/'+id+'/years/2026/classes/'+classId+'/courses/'+course+'/group-registration');
  assert.equal(institutionPath('GET',params),null);
  assert.equal(options.method,'POST');
  assert.deepEqual(JSON.parse(options.body),input);
});
