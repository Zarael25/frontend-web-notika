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

test('Classroom requires the exact class and annual scope',()=>{
  const path=(method,params={})=>institutionPath(method,new URLSearchParams({resource:'classroom',id,year:'2026',classId:id,...params}));
  for(const method of ['GET','POST']) assert.equal(path(method),'/institutions/'+id+'/years/2026/classes/'+id+'/classroom');
  for(const params of [{year:''},{classId:''},{course:id},{subject:id},{id:'invalid'}]) assert.equal(path('POST',params),null);
  assert.equal(path('PATCH'),null);
});

test('student matching only uses the scoped classroom route',()=>{
  const path=method=>institutionPath(method,new URLSearchParams({resource:'classroom-students',id,year:'2026',classId:id}));
  for(const method of ['GET','POST']) assert.equal(path(method),'/institutions/'+id+'/years/2026/classes/'+id+'/classroom/students');
  assert.equal(path('DELETE'),null);
});

import {annualLimits} from '../src/modules/evaluation/annual.ts';
test('annual limits use only institution and year and require confirmed revision',async t=>{
  const path=(method,extra={})=>institutionPath(method,new URLSearchParams({id,year:'2026',resource:'annual-limits',...extra}));
  assert.equal(path('GET'),'/institutions/'+id+'/years/2026/classes/annual-limits');
  assert.equal(path('POST'),path('GET'));
  for(const extra of [{year:''},{subject:id},{course:id},{term:'2'},{classId:id}]) assert.equal(path('POST',extra),null);
  const input={practice:39,exam:46,revision:1};
  t.mock.method(globalThis,'fetch',async(_,options)=>{
    assert.equal(options.method,'POST');
    assert.deepEqual(JSON.parse(options.body),{...input,confirmed:true});
    return Response.json({...input,revision:2,institutionId:id,academicYear:2026,mixed:false,classes:2});
  });
  assert.equal((await annualLimits(id,'2026',input)).revision,2);
  await assert.rejects(annualLimits(id,'2027',input));
});

test('Classroom work stays within the class and year',()=>{
  const path=(method,params={})=>institutionPath(method,new URLSearchParams({resource:'classroom-work',id,year:'2026',classId:id,...params}));
  for(const method of ['GET','POST']) assert.equal(path(method),'/institutions/'+id+'/years/2026/classes/'+id+'/classroom/work');
  for(const params of [{classId:''},{year:'1'},{teacher:id},{course:id}]) assert.equal(path('POST',params),null);
  assert.equal(path('PATCH'),null);
});

test('submission reads require the scoped class route and exclude identifiers in the query',()=>{
  const path=(method,params={})=>institutionPath(method,new URLSearchParams({resource:'classroom-submissions',id,year:'2026',classId:id,...params}));
  assert.equal(path('POST'),'/institutions/'+id+'/years/2026/classes/'+id+'/classroom/submissions');
  assert.equal(path('GET'),null);
  for(const params of [{id:''},{classId:'bad'},{year:''},{userId:'other'},{workId:'work'}]) assert.equal(path('POST',params),null);
});

import {readPreview,previewGrid} from '../src/modules/evaluation/readPreview.ts';

test('import preview flags partial reads and roster changes without discarding completed work',async t=>{
  const works=['one','two','three'].map(id=>({id,title:id,max:40,code:id}));
  const results={};
  t.mock.method(globalThis,'fetch',async(_,options)=>{
    const {workId}=JSON.parse(options.body);
    if(workId==='two') return new Response(null,{status:503});
    return Response.json({title:workId,max:40,snapshot:"a".repeat(64),unmatched:0,rows:[{studentCode:workId,status:'graded',action:'create',score:32}]});
  });
  await readPreview(new URL('https://example.test'),works,1,'v',new AbortController().signal,(id,r)=>results[id]=r);
  assert.equal(results.one.rows[0].score,32);
  assert.equal(results.two,null);
  assert.equal(results.three,null);
});

test('cancelling a preview ignores in-flight replies and stops the queue',async t=>{
  const controller=new AbortController();
  const mock=t.mock.method(globalThis,'fetch',async()=>{controller.abort();return new Response(null,{status:503});});
  const results=[];
  await readPreview(new URL('https://example.test'),[{id:'one'},{id:'two'}],1,'v',controller.signal,id=>results.push(id));
  assert.deepEqual(results,[]);
  assert.equal(mock.mock.callCount(),1);
});

test('grade matrix sorts work numerically, groups by permanent code and combines filters',()=>{
  const works=['EX02','TP10','TP01','EX01'].map(code=>({id:code,code}));
  const person={studentCode:'a',displayName:'María',action:'create',status:'graded',score:35};
  const results=Object.fromEntries(works.map(w=>[w.id,{unmatched:0,rows:[person,{...person,studentCode:'b'}]}]));
  results.EX02.rows[0]={...person,action:'conflict',status:'review',score:undefined,observed:0};
  results.TP10.rows[1]={...person,studentCode:'b',status:'pendingGrade',score:undefined};
  const all=previewGrid(works,results,'','','');
  assert.deepEqual(all.columns.map(w=>w.short),['P1','P10','E1','E2']);
  assert.equal(all.visible.length,2);
  assert.equal(all.totals.create,7);
  const view=previewGrid(works,results,'','conflict','maria');
  assert.equal(view.visible.length,1);
  assert.equal(view.visible[0].cells.size,1);
  assert.equal(view.visible[0].cells.get('EX02').observed,0);
  assert.equal(previewGrid(works,results,'TP10','pendingGrade','b').visible[0].person.studentCode,'b');
  assert.equal(previewGrid(works,results,'TP01','conflict','').visible.length,0);
  assert.equal(previewGrid(works,{...results,TP01:null},'','','').visible[0].cells.size,3);
});

test('import confirmation and history stay scoped to a class',()=>{
  const path=(method,extra={})=>institutionPath(method,new URLSearchParams({resource:'classroom-imports',id,year:'2026',classId:id,...extra}));
  for(const method of ['GET','POST']){
    assert.equal(path(method),'/institutions/'+id+'/years/2026/classes/'+id+'/classroom/imports');
    assert.equal(path(method,{classId:''}),null);
    assert.equal(path(method,{student:'other'}),null);
  }
  assert.equal(path('DELETE'),null);
});

test('Classroom rejects partial or ambiguous evidence, then accepts a fresh complete preview',async t=>{
  const work={id:'fixture',title:'Ejemplo',max:40,code:'TP01'};
  const row={studentCode:'EST-1',status:'graded',action:'create',score:28,displayName:'Luna Ana'};
  const complete={title:work.title,max:40,rows:[row],unmatched:0,snapshot:'b'.repeat(64)};
  const replies=[new Response(null,{status:403}),Response.json({...complete,snapshot:null}),
    Response.json({...complete,rows:[row,row]}),Response.json(complete)];
  t.mock.method(globalThis,'fetch',async()=>replies.shift());
  const responses=[];
  for(let i=0;i<4;i++) await readPreview(new URL('https://example.test'),[work],1,'v',new AbortController().signal,(_,r)=>responses.push(r));
  assert.deepEqual(responses,[null,null,null,complete]);
  assert.equal(previewGrid([work],{fixture:responses[3]},'','create','luna').visible.length,1);
});

import {savedBook,displayCell} from '../src/modules/evaluation/savedBook.ts';

test('saved gradebook is GET only and rejects another class, term or partial matrix',async t=>{
  const params=new URLSearchParams({id,resource:'gradebook',year:'2026',classId:id,ordinal:'2'});
  assert.equal(institutionPath('GET',params),'/institutions/'+id+'/years/2026/classes/'+id+'/gradebook/2');
  assert.equal(institutionPath('POST',params),null);
  params.set('ordinal','4');
  assert.equal(institutionPath('GET',params),null);
  const data={institutionId:id,academicYear:2026,classId:id,subjectId:id,ordinal:2,activities:[{}],students:[{cells:[{}]}]};
  let response=data;
  t.mock.method(globalThis,'fetch',async()=>Response.json(response));
  const read=()=>savedBook(id,'2026',id,id,2,new AbortController().signal);
  assert.deepEqual(await read(),data);
  for(const change of [{ordinal:3},{classId:'other'},{subjectId:'other'},{students:[{cells:[]}]}]){
    response={...data,...change};
    await assert.rejects(read());
  }
});

test('empty saved cells never become ones, and the draft is identifiable',()=>{
  assert.equal(displayCell({status:'missing'}).score,'—');
  assert.equal(displayCell({status:'review',observed:0}).label,'Revisar');
  assert.equal(displayCell({status:'pendingDelivery',draft:1}).score,1);
  assert.equal(displayCell({status:'graded',original:23,draft:30,published:20}).label,'Borrador');
});

import {changeActivity} from '../src/modules/evaluation/savedBook.ts';
test('imported activities only send confirmed changes to the scoped register',async t=>{
  const book={institutionId:id,academicYear:2026,classId:id,ordinal:2,revision:4};
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    const params=new URL(url,'https://example.test').searchParams;
    assert.equal(institutionPath(opts.method,params),'/institutions/'+id+'/years/2026/classes/'+id+'/gradebook/2/activity');
    assert.equal(institutionPath('GET',params),null);
    calls.push(JSON.parse(opts.body));
    return calls.length===1?Response.json({operation:'edit'}):Response.json({code:'aboveMaximum'},{status:409});
  });
  assert.equal(await changeActivity(book,{id},'edit','exam',2),'edit');
  assert.deepEqual(calls[0],{assessmentId:id,operation:'edit',revision:4,category:'exam',number:2,confirmed:true});
  await assert.rejects(changeActivity(book,{id},'edit','practice',2),/superan/);
});

import {updateExclusions} from '../src/modules/evaluation/savedBook.ts';
test('M10.04 · bulk exclusions stay local and are hidden from pending filters',async t=>{
  const book={institutionId:id,academicYear:2026,classId:id,ordinal:3,revision:7};
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    const query=new URL(url,'https://example.test').searchParams;
    assert.equal(institutionPath('GET',query),null);
    assert.equal(institutionPath(options.method,query),'/institutions/'+id+'/years/2026/classes/'+id+'/gradebook/3/exclusions');
    assert.deepEqual(JSON.parse(options.body),{confirmed:true,revision:7,assessmentId:id,exclude:['a'],restore:['b']});
    return Response.json({excluded:1,restored:1});
  });
  await updateExclusions(book,id,['a'],['b']);
  assert.equal(displayCell({status:'unassigned',localExcluded:true,draft:1}).score,'—');
  const results={a:{rows:[{studentCode:'x',displayName:'Demo',localExcluded:true,status:'pendingDelivery',action:'excluded'}],unmatched:0}};
  const view=filter=>previewGrid([{id:'a',code:'TP01'}],results,'',filter,'');
  assert.equal(view('pendingDelivery').visible.length,0);
  assert.equal(view('excluded').visible.length,1);
});

import {tableRows,matchesCell} from '../src/modules/evaluation/savedBook.ts';
test('M10.05 · versions never substitute another score or hide review',()=>{
  const cell={status:'review',original:22,draft:24,published:21};
  for(const key of ['original','draft','published']){
    assert.equal(displayCell(cell,key).score,cell[key]);
    assert.equal(displayCell(cell,key).color,'conflict');
    assert.ok(matchesCell(cell,key));
  }
  assert.equal(displayCell({status:'graded',draft:24},'published').score,'—');
  assert.equal(displayCell({...cell,status:'unassigned'},'published').score,'—');
  assert.equal(matchesCell({...cell,localExcluded:true},'pending'),false);
});
test('M10.05 · category and student filters preserve the activity of each cell',()=>{
  const row={studentCode:'A1',displayName:'Águila',parallel:'A',cells:[{status:'pendingGrade'},{status:'graded',published:34}]};
  const book={activities:[{category:'practice'},{category:'exam'}],students:[row]};
  assert.equal(tableRows(book,'agui','A','exam','pending').rows.length,0);
  assert.equal(tableRows(book,'A1','A','exam','published').rows[0].cells[0].published,34);
  assert.equal(tableRows(book,'','B','','all').rows.length,0);
  assert.equal(tableRows(book,'','','practice','pending').rows.length,1);
});

import {draftLabel,editableCell,saveCorrections} from '../src/modules/evaluation/savedBook.ts';
test('M10.06 · pending hides fallback only in summary, decimal input and owner actions',async t=>{
  const cell={status:'pendingGrade',draftResult:'pendingGrade',published:27,original:30};
  assert.equal(displayCell(cell).score,'—');
  assert.equal(displayCell(cell,'published').score,27);
  assert.equal(draftLabel('2,5',cell,40,false),'2.5');
  assert.equal(draftLabel('copy',cell,40,false),null);
  assert.equal(draftLabel('40.1',cell,40,true),null);
  assert.equal(editableCell({...cell,status:'unassigned'},true),false);
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    const params=new URL(url,'http://localhost').searchParams;
    assert.equal(institutionPath('GET',params),null);
    assert.equal(institutionPath(options.method,params),'/institutions/'+id+'/years/2026/classes/'+id+'/gradebook/3/drafts');
    assert.equal(JSON.parse(options.body).copyConfirmed,false);
    return new Response('{}');
  });
  await saveCorrections({institutionId:id,classId:id,academicYear:2026,ordinal:3,revision:1},'Control',[{seatId:id,assessmentId:id,value:'30'}],false);
});

import {nextDraftCell} from '../src/modules/evaluation/savedBook.ts';
test('M10.06 · arrow and Enter navigation skips locked rows and stops at the edge',()=>{
  const g={status:'graded'},x={status:'unassigned'};
  const rows=[{cells:[g,x,g]},{cells:[x,g,g]},{cells:[g,g,g]}];
  assert.equal(nextDraftCell(rows,true,0,0,'ArrowRight',false),'0:2');
  assert.equal(nextDraftCell(rows,true,0,2,'ArrowLeft',false),'0:0');
  assert.equal(nextDraftCell(rows,true,0,0,'Enter',false),'2:0');
  assert.equal(nextDraftCell(rows,true,2,0,'Enter',true),'0:0');
  assert.equal(nextDraftCell(rows,true,2,0,'ArrowDown',false),null);
  assert.equal(nextDraftCell(rows,true,0,0,'5',false),undefined);
});

import {averageDetails} from '../src/modules/evaluation/savedBook.ts';
test('M10.08 · category filters preserve the whole term and explain the divisor',()=>{
  const controls={summary:{subtotal:{points:67}}};
  const book={activities:[{category:'practice'},{category:'exam'}],students:[{displayName:'A',studentCode:'ABC',controls,cells:[{},{}]}]};
  const row=tableRows(book,'','','practice','all').rows[0];
  assert.equal(row.cells.length,1);
  assert.equal(row.controls.summary.subtotal.points,67);
  assert.equal(averageDetails({counted:2,pendingGrade:1,unassigned:1,review:0,pendingDelivery:0}),
    '2 en el cálculo · 1 por calificar · 1 sin asignar o excluidas');
});

import {gradeColumns} from '../src/modules/evaluation/savedBook.ts';
test('M10.08 · each visible group ends with its average without shifting grade indices',()=>{
  const p={category:'practice'},e={category:'exam'};
  assert.deepEqual(gradeColumns([p,p,p,e,e]),[0,1,2,'practice',3,4,'exam']);
  assert.deepEqual(gradeColumns([p]),[0,'practice']);
  assert.deepEqual(gradeColumns([e,e]),[0,1,'exam']);
  assert.deepEqual(gradeColumns([]),[]);
});

import {compareCell} from '../src/modules/evaluation/readPreview.ts';
test('M10.09 · protected changes, delivery and exclusions differ from a fresh conflict',()=>{
  const c={status:'graded',original:31,draft:31,source:'classroom'};
  assert.equal(compareCell(c),'same');
  assert.equal(compareCell({...c,published:25}),'different');
  assert.equal(compareCell({...c,source:'manual',draft:35}),'manual');
  assert.equal(compareCell({...c,source:'manual',draft:35},{action:'conflict'}),'conflict');
  assert.equal(compareCell({...c,status:'pendingGrade'}),'pending');
  assert.equal(compareCell({...c,localExcluded:true},{action:'conflict'}),'excluded');
  assert.equal(compareCell(c,{action:'change'}),'changed');
  assert.equal(compareCell({...c,status:'review'}),'conflict');
  const params=new URLSearchParams({id,resource:'comparison',year:'2026',classId:id,ordinal:'2'});
  assert.equal(institutionPath('GET',params),'/institutions/'+id+'/years/2026/classes/'+id+'/gradebook/2/comparison');
  assert.equal(institutionPath('POST',params),null);
});

import {readComparison} from '../src/modules/evaluation/readPreview.ts';
test('M10.09 · live comparison matches linked work by period and code and discards partial rosters',async t=>{
  const old=globalThis.window;
  globalThis.window={location:{origin:'http://localhost'}};
  t.after(()=>{if(old===undefined)delete globalThis.window;else globalThis.window=old;});
  const a={id:'local',linked:true,code:'TP01',max:40};
  const b={institutionId:id,classId:id,academicYear:2026,ordinal:3,activities:[a],students:[{studentCode:'A'}]};
  let code='A';
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    if(url.searchParams.get('resource')==='classroom-work'){
      assert.equal(opts.method,undefined);
      return Response.json({version:'v',rows:[1,3].map(ordinal=>({...a,ordinal,id:String(ordinal),title:'Example'}))});
    }
    assert.equal(url.searchParams.get('resource'),'classroom-submissions');
    assert.equal(JSON.parse(opts.body).workId,'3');
    return Response.json({snapshot:'a'.repeat(64),unmatched:0,title:'Example',max:40,
      rows:[{studentCode:code,status:'graded',action:'same',score:30}]});
  });
  const run=()=>readComparison(b,new AbortController().signal,()=>{});
  assert.equal((await run()).get('local').rows.get('A').score,30);
  code='B';
  await assert.rejects(run());
});

import {readGradeAudit} from '../src/modules/evaluation/savedBook.ts';
test('M10.10 · read-only audit rejects a response from another class, year or term',async t=>{
  const body={classId:id,institutionId:id,academicYear:2026,ordinal:2,entries:[]};
  let patch={};
  t.mock.method(globalThis,'fetch',async url=>{
    const params=new URL(url,'http://localhost').searchParams;
    assert.equal(institutionPath('GET',params),'/institutions/'+id+'/years/2026/classes/'+id+'/gradebook/2/audit');
    assert.equal(institutionPath('POST',params),null);
    return Response.json({...body,...patch});
  });
  const read=()=>readGradeAudit(id,'2026',id,2,new AbortController().signal);
  assert.deepEqual(await read(),[]);
  for(patch of [{classId:'other'},{ordinal:3},{academicYear:2025},{institutionId:'other'}])await assert.rejects(read());
});

test('M11.04 · SIGLA only accepts POST for one class and term',()=>{
  const params=new URLSearchParams({resource:'codes',id,year:'2026',classId:id,ordinal:'3'});
  assert.equal(institutionPath('POST',params),'/institutions/'+id+'/years/2026/classes/'+id+'/gradebook/3/codes');
  assert.equal(institutionPath('GET',params),null);
  params.set('ordinal','4');assert.equal(institutionPath('POST',params),null);
});

test('M11.05 · scope header requests to class and term',()=>{
  const q=new URLSearchParams({resource:'headers',id,year:'2026',classId:id,ordinal:'3'});
  assert.equal(institutionPath('POST',q),'/institutions/'+id+'/years/2026/classes/'+id+'/gradebook/3/headers');
  assert.equal(institutionPath('GET',q),null);
  q.set('fileId','another');assert.equal(institutionPath('POST',q),null);
});

test('M11.06 · preview is scoped and read-only',()=>{
  const q=new URLSearchParams({resource:'sync-preview',id,year:'2026',classId:id,ordinal:'3'});
  assert.equal(institutionPath('GET',q),'/institutions/'+id+'/years/2026/classes/'+id+'/gradebook/3/sync-preview');
  assert.equal(institutionPath('POST',q),null);
  q.set('ordinal','4');assert.equal(institutionPath('GET',q),null);
});

test('M11.07 · decisions can only be submitted in a class and term',()=>{
  const q=new URLSearchParams({resource:'decisions',id,year:'2026',classId:id,ordinal:'3'});
  assert.equal(institutionPath('POST',q),'/institutions/'+id+'/years/2026/classes/'+id+'/gradebook/3/decisions');
  assert.equal(institutionPath('GET',q),null);
  q.set('ordinal','0');assert.equal(institutionPath('POST',q),null);
});

test('M11.08 · send grades only by POST within an explicit term',()=>{
  const q=new URLSearchParams({resource:'sync',id,year:'2026',classId:id,ordinal:'3'});
  assert.equal(institutionPath('POST',q),'/institutions/'+id+'/years/2026/classes/'+id+'/gradebook/3/sync');
  assert.equal(institutionPath('GET',q),null);
  q.set('score','10');assert.equal(institutionPath('POST',q),null);
});

test('M11.09 · verify grades only by POST within an explicit term',()=>{
  const q=new URLSearchParams({resource:'verify',id,year:'2026',classId:id,ordinal:'3'});
  assert.equal(institutionPath('POST',q),'/institutions/'+id+'/years/2026/classes/'+id+'/gradebook/3/verify');
  assert.equal(institutionPath('GET',q),null);
  q.set('score','10');assert.equal(institutionPath('POST',q),null);
});

test('M11.10 · daily review and trial routes are read-only',()=>{
  for(const resource of ['daily-review','trial-review']){
    const q=new URLSearchParams({resource});
    assert.equal(institutionPath('GET',q),'/institutions/reviews/'+resource.split('-')[0]);
    assert.equal(institutionPath('POST',q),null);
    q.set('id',id);assert.equal(institutionPath('GET',q),null);
  }
  const q=new URLSearchParams({resource:'daily',id,year:'2026',classId:id,ordinal:'3'});
  assert.equal(institutionPath('GET',q),'/institutions/'+id+'/years/2026/classes/'+id+'/gradebook/3/daily');
  assert.equal(institutionPath('POST',q),null);
});

import {matchSheets,sheetDifference,readSheets} from '../src/modules/evaluation/readPreview.ts';
test('Comparison · joins by student code and activity, preserves manual drafts and rejects stale or duplicate rows',async t=>{
  const book={classId:'c',ordinal:3,academicYear:2026,institutionId:'school',
    activities:[{id:'p',code:'TP01',category:'practice'},{id:'e',code:'EX02',category:'exam'}],
    students:['A','B'].map(studentCode=>({studentCode,cells:[{published:1,original:1,basis:'zero'},
      {published:20,draft:30,draftRevision:2,source:'manual'}]}))};
  const view={classId:'c',ordinal:3,fileId:'f',activities:[{code:'E2',category:'exam'},{code:'P1',category:'practice'}],
    students:['B','A'].map((studentCode,i)=>({studentCode,tab:'3'+studentCode,cells:[
      {address:'H6',current:20,status:'change',revision:2,published:20},
      {address:'M6',current:i?1:5,status:i?'same':'conflict',published:1}]}))};
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    assert.match(url,/resource=sync-preview/);assert.equal(init.method??'GET','GET');
    return Response.json(view);
  });
  const result=await readSheets(book,new AbortController().signal);
  assert.equal(result.get('A').get('p').current,1);
  assert.equal(result.get('B').get('p').status,'conflict');
  assert.equal(result.get('A').get('e').address,'H6');
  assert.equal(book.students[0].cells[1].draft,30);
  for(const status of ['create','change','conflict'])assert.equal(sheetDifference(status),true);
  for(const status of ['same','excluded',undefined])assert.equal(sheetDifference(status),false);
  assert.throws(()=>matchSheets(book,{...view,ordinal:1}));
  assert.throws(()=>matchSheets(book,{...view,students:[view.students[0],view.students[0]]}));
  assert.throws(()=>matchSheets(book,{...view,activities:[view.activities[0],view.activities[0]]}));
  view.students[0].cells[0].revision++;
  assert.throws(()=>matchSheets(book,view));
});
