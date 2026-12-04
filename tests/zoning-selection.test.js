import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeZoningCandidateEligible,selectNativeZoningCandidate} from '../src/zoning-selection.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-zoning-selection.json',import.meta.url),'utf8'));

test('eligibility matches 324 evaluations of the captured native x86 routine',()=>{
  assert.equal(source.sourceSha256,'4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35');
  assert.equal(source.filters.length,324);
  for(const [index,row] of source.filters.entries())
    assert.equal(nativeZoningCandidateEligible(row.candidate,row.tool),row.expected,'native filter case '+index);
});

test('nearest candidate matches 125 native executions with supplied spatial-query order',()=>{
  assert.equal(source.selections.length,125);
  for(const [index,row] of source.selections.entries()){
    const before=structuredClone(row);
    assert.equal(selectNativeZoningCandidate(row.point,row.candidates,row.tool),row.expectedIndex===null?null:row.candidates[row.expectedIndex],'native selection case '+index);
    assert.deepEqual(row,before,'selection must not change source/query order');
  }
});

test('dezone skips the +0x10 sentinel restriction but still checks the full 256-bit mask',()=>{
  const tool={mode:1,pathTypeMask:[0,0,0,0,0,0,0,0x80000000]};
  const candidate={field10:0,pathType:255,blockedByte:0};
  assert.equal(nativeZoningCandidateEligible(candidate,tool),true);
  for(const pathType of [0,31,223,254,256,0xffffffff])
    assert.equal(nativeZoningCandidateEligible({...candidate,pathType},tool),false);
  assert.equal(nativeZoningCandidateEligible(candidate,{...tool,mode:0}),false);
  assert.equal(nativeZoningCandidateEligible({...candidate,field10:-1},{...tool,mode:0}),true);
  assert.equal(nativeZoningCandidateEligible({...candidate,pathType:256},{...tool,mode:0}),false);
  assert.equal(nativeZoningCandidateEligible({...candidate,blockedByte:1},{...tool,mode:0}),false);
});

test('partial records and invalid queries fail instead of silently granting eligibility',()=>{
  const tool={mode:0,pathTypeMask:Array(8).fill(0)};
  for(const candidate of [{},{field10:0,pathType:0},{field10:0,pathType:0,blockedByte:256}])
    assert.throws(()=>nativeZoningCandidateEligible(candidate,tool),/candidate/);
  assert.throws(()=>nativeZoningCandidateEligible({field10:0,pathType:0,blockedByte:0},{...tool,pathTypeMask:[0]}),/mask/);
  assert.throws(()=>selectNativeZoningCandidate({x:Infinity,y:0},[],tool),/query/);
  assert.throws(()=>selectNativeZoningCandidate({x:0,y:0},[{field10:-1,pathType:0,blockedByte:0}],{...tool,pathTypeMask:Array(8).fill(0xffffffff)}),/center/);
});
