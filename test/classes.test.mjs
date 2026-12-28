import {test} from 'node:test';
import assert from 'node:assert/strict';
import {institutionPath} from '../src/modules/institutions/path.ts';
import {listClasses,classesForSubject,classesForTeacher,classesForCourse} from '../src/modules/subjects/classes.ts';

const id='1'.repeat(24);
test('class requests require an institution and year and only support GET and POST',()=>{
  const path=(method,params={})=>institutionPath(method,new URLSearchParams({resource:'classes',id,year:'2026',...params}));
  for(const method of ['GET','POST']) assert.equal(path(method),'/institutions/'+id+'/years/2026/classes');
  for(const params of [{year:''},{id:''},{teacher:id},{course:id},{subject:id}]) assert.equal(path('POST',params),null);
  assert.equal(path('PATCH'),null);
});

test('class list rejects a different academic year',async t=>{
  t.mock.method(globalThis,'fetch',async()=>Response.json([{institutionId:id,id,academicYear:2025,
    courseIds:[id],terms:[{},{},{}]}]));
  await assert.rejects(listClasses(id,'2026'),/verificar/);
});

test('subject navigation only allows scoped reads',()=>{
  const path=(method,params={})=>institutionPath(method,new URLSearchParams({
    resource:'subject-classes',id,year:'2026',subject:id,...params}));
  assert.equal(path('GET'),'/institutions/'+id+'/years/2026/classes/by-subject/'+id);
  for(const params of [{subject:'bad'},{year:''},{course:id},{teacher:id}]) assert.equal(path('GET',params),null);
  assert.equal(path('POST'),null);
});

test('subject navigation rejects a class from another subject',async t=>{
  t.mock.method(globalThis,'fetch',async()=>Response.json([{institutionId:id,id,academicYear:2026,
    subjectId:'2'.repeat(24),teacherName:'Docente',courseIds:[id],terms:[{},{},{}]}]));
  await assert.rejects(classesForSubject(id,'2026',id),/materia/);
});

test('teacher navigation only accepts a scoped read',()=>{
  const path=(method,params={})=>institutionPath(method,new URLSearchParams({
    resource:'teacher-classes',id,year:'2026',teacher:id,...params}));
  assert.equal(path('GET'),'/institutions/'+id+'/years/2026/classes/by-teacher/'+id);
  for(const params of [{teacher:'bad'},{year:''},{course:id},{subject:id}]) assert.equal(path('GET',params),null);
  assert.equal(path('POST'),null);
});

test('teacher navigation cannot display assignments belonging to another teacher',async t=>{
  t.mock.method(globalThis,'fetch',async()=>Response.json([{institutionId:id,id,academicYear:2026,
    subjectId:id,teacherId:'2'.repeat(24),courseIds:[id],terms:[{},{},{}]}]));
  await assert.rejects(classesForTeacher(id,'2026',id),/profesor/);
});

test('course navigation only accepts a scoped read',()=>{
  const path=(method,params={})=>institutionPath(method,new URLSearchParams({
    resource:'course-classes',id,year:'2026',course:id,...params}));
  assert.equal(path('GET'),'/institutions/'+id+'/years/2026/classes/by-course/'+id);
  for(const params of [{course:'bad'},{year:''},{subject:id},{teacher:id}]) assert.equal(path('GET',params),null);
  assert.equal(path('POST'),null);
});

test('a shared class is accessible only from its own courses',async t=>{
  const other='2'.repeat(24);
  const row={institutionId:id,id,academicYear:2026,subjectId:id,subjectName:'Diseño',
    subjectActive:true,subjectColor:'#123456',teacherName:'Docente',courseIds:[id,other],terms:[{},{},{}]};
  t.mock.method(globalThis,'fetch',async()=>Response.json([row]));
  assert.deepEqual(await classesForCourse(id,'2026',id),[row]);
  assert.deepEqual(await classesForCourse(id,'2026',other),[row]);
  await assert.rejects(classesForCourse(id,'2026','3'.repeat(24)),/curso/);
});
