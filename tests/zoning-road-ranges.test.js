import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {classifyNativeZoningRoadRange} from '../src/zoning-road-ranges.js';
import {nativeZoningRoadRangeFrontage} from '../src/zoning-road-collection.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-road-ranges.json',import.meta.url),'utf8'));
const state=row=>({...row.transport,segments:new Map(row.transport.segments),paths:new Map(row.transport.paths)});
test('road range normalization matches the original caller comparison and clamp block',()=>{
  assert.equal(source.cases.length,276);
  source.cases.forEach((row,i)=>{const result=classifyNativeZoningRoadRange(row);assert.deepEqual({start:result.start,end:result.end},row.expected,'native range '+i);});
});
test('normalized sections feed the original driver in order with shared range metadata',()=>{
  assert.equal(source.combined.length,32);
  source.combined.forEach((row,i)=>{
    const options={...row.options,requestedStart:row.requestedStart,requestedEnd:row.requestedEnd,bounds:[-2048,-2048,-1000,2048,2048,1000],stride:8,depth:128};
    if(row.expected.knownNativeDefect){assert.throws(()=>nativeZoningRoadRangeFrontage(state(row),row.pathIndex,options),/converge/,'native seam '+i);return;}
    const result=nativeZoningRoadRangeFrontage(state(row),row.pathIndex,options),expected=row.expected;
    assert.deepEqual(result.edge,row.expectedEdge,'combined edge '+i);
    assert.deepEqual(result.range,{start:expected.start,end:expected.end,sections:expected.sections},'combined schedule '+i);
    assert.deepEqual(result.records,expected.records,'combined records '+i);
    assert.deepEqual(result.sections.map(r=>r.records),expected.sectionRecords,'combined per-section records '+i);
    for(const key of ['distance','startFraction','cursorDistance','marker'])assert.deepEqual(result[key],expected[key],'combined final '+key+' '+i);
  });
});
test('the middle driver remains scheduled for an equal requested marker',()=>{
  const p={piece:0,parameter:.5},result=classifyNativeZoningRoadRange({fullStart:{piece:0,parameter:0},fullEnd:{piece:0,parameter:1},requestedStart:p,requestedEnd:p});
  assert.equal(result.sections.length,3);assert.deepEqual(result.sections[1],{start:p,end:p});
});
test('nonfinite markers and invalid full bounds are rejected before walking',()=>{
  const options={fullStart:{piece:0,parameter:0},fullEnd:{piece:0,parameter:1},requestedStart:{piece:0,parameter:0},requestedEnd:{piece:0,parameter:1}};
  assert.throws(()=>classifyNativeZoningRoadRange({...options,requestedStart:{piece:0,parameter:NaN}}),/marker/);
  assert.throws(()=>classifyNativeZoningRoadRange({...options,fullEnd:{piece:-1,parameter:1}}),/bounds/);
});
