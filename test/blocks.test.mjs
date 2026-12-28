import {test} from 'node:test';
import assert from 'node:assert/strict';
import {institutionPath} from '../src/modules/institutions/path.ts';
import {blockDirectory} from '../src/modules/subjects/blocks.ts';

const id='1'.repeat(24);
test('block administration belongs to a school, independent of year',()=>{
  const path=(method,params={})=>institutionPath(method,new URLSearchParams({resource:'exclusive-blocks',id,...params}));
  for(const method of ['GET','PUT']) assert.equal(path(method),'/institutions/'+id+'/exclusive-blocks');
  for(const params of [{year:'2026'},{id:''},{teacher:id},{course:id},{subject:id}]) assert.equal(path('PUT',params),null);
  assert.equal(path('POST'),null);
});

test('blocks cannot be read from another school',async t=>{
  t.mock.method(globalThis,'fetch',async()=>Response.json({institutionId:'2'.repeat(24),revision:1,
    blocks:[],usedCodes:[],subjectsWithClasses:[]}));
  await assert.rejects(blockDirectory(id),/verificar/);
});
