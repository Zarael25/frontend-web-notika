import {test} from 'node:test';
import assert from 'node:assert/strict';
import {institutionPath} from '../src/modules/institutions/path.ts';
import {unlinkClassroom,listAccounts,updateAccount,cleanFields,checkIdentity,getProfile,saveProfile} from '../src/modules/students/account-api.ts';

const id='1'.repeat(24),student='2'.repeat(24);
const row={id:student,classroomLinked:false,displayName:'Vega Ana',hasSingleSurname:true,studentCode:'EST-1',active:true,revision:1};
test('accounts proxy permits only scoped list, status and password requests',()=>{
  const path=(method,extra)=>institutionPath(method,new URLSearchParams({id,resource:'students',...extra}));
  const base='/institutions/'+id+'/students';
  assert.equal(path('GET'),base);
  assert.equal(path('PATCH',{student}),base+'/'+student+'/status');
  assert.equal(path('PUT',{student}),base+'/'+student+'/password');
  for (const extra of [{},{student:'../'},{student,year:'2026'},{student,resource:'teachers'}])
    assert.equal(path('PATCH',extra),null);
  assert.equal(path('POST'),null);
  assert.equal(path('GET',{student}),null);
});

test('account client separates password changes from status and handles conflicts',async t=>{
  const calls=[];
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(options.cache,'no-store');
    assert.equal(options.headers['X-Notika-Client'],'web');
    assert.ok(!url.includes('secret'));
    calls.push([options.method,options.body && JSON.parse(options.body)]);
    if(calls.length===4) return new Response(null,{status:409});
    return Response.json(options.method==='GET'?[row]:{...row,revision:2,active:options.method==='PUT'});
  });
  assert.deepEqual(await listAccounts(id),[row]);
  await updateAccount(id,row);
  await updateAccount(id,row,'test-secret-phrase');
  assert.deepEqual(calls,[['GET',undefined],['PATCH',{revision:1,active:false}],
    ['PUT',{revision:1,password:'test-secret-phrase'}]]);
  await assert.rejects(updateAccount(id,row),/cuenta cambió/);
});

test('profile paths require a school and accept only explicit operations',()=>{
  const path=(method,extra)=>institutionPath(method,new URLSearchParams({id,resource:'student-profile',...extra}));
  const base='/institutions/'+id+'/students';
  assert.equal(path('POST'),base);
  assert.equal(path('GET',{student}),base+'/'+student);
  assert.equal(path('PATCH',{student}),base+'/'+student);
  assert.equal(path('POST',{resource:'student-check'}),base+'/check');
  for(const method of ['PUT','POST','DELETE']) assert.equal(path(method,{student}),null);
  for(const extra of [{},{student:'../'},{student,year:'2026'},{student,resource:'student-check'}])
    assert.equal(path('GET',extra),null);
});

test('manual profile preserves identity text, validates contact and separates account changes',async t=>{
  const fields={identityNumber:' 00123-X ',displayName:' Vega Ana ',hasSingleSurname:true,
    email:' ana@example.com ',mobilePhone:'+59170000001'};
  for(const change of [{displayName:' '},{identityNumber:''},{email:'bad'},{mobilePhone:'123'}])
    assert.throws(()=>cleanFields({...fields,...change}));
  const clean=cleanFields(fields);
  assert.equal(clean.identityNumber,'00123-X');
  assert.equal(clean.email,'ana@example.com');
  const full={...row,...clean,active:false};
  const calls=[];
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.doesNotMatch(url,/00123|example.com/);
    const body=options.body && JSON.parse(options.body);
    calls.push([options.method,body]);
    if(url.includes('student-check')) return Response.json({taken:true,studentId:student});
    if(calls.length===5) return new Response(null,{status:409});
    return Response.json(options.method==='PATCH'?{...full,...body,revision:2}:full);
  });
  assert.deepEqual(await checkIdentity(id,fields.identityNumber),{taken:true,studentId:student});
  assert.deepEqual(await getProfile(id,student),full);
  await saveProfile(id,{...fields,password:'ignored'},false);
  await saveProfile(id,{...full,email:''},true,full);
  assert.deepEqual(calls,[['POST',{identityNumber:'00123-X'}],['GET',undefined],
    ['POST',{...clean,active:false}],['PATCH',{...clean,email:'',revision:1}]]);
  await assert.rejects(saveProfile(id,fields,true),/carnet ya está registrado/);
});

test('only a confirmed, scoped Classroom unlink can clear an existing association',async t=>{
  const route=(method,extra={})=>institutionPath(method,new URLSearchParams({id,student,resource:'student-classroom',...extra}));
  assert.equal(route('PATCH'),'/institutions/'+id+'/students/'+student+'/classroom');
  assert.equal(route('GET'),null);
  assert.equal(route('PATCH',{student:'bad'}),null);
  assert.equal(route('PATCH',{year:'2026'}),null);
  const previous={...row,identityNumber:'123',classroomLinked:true,classroomUserId:'example'};
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    assert.equal(opts.method,'PATCH');
    assert.ok(!url.includes('example'));
    assert.deepEqual(JSON.parse(opts.body),{revision:1,confirmed:true,classroomUserId:'example'});
    return Response.json({...row,revision:2});
  });
  assert.equal((await unlinkClassroom(id,previous)).classroomLinked,false);
  await assert.rejects(unlinkClassroom(id,row));
});
