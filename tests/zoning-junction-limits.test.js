import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeZoningJunctionMarkers} from '../src/zoning-junction-limits.js';
import {nativeZoningRoadRangeFrontage} from '../src/zoning-road-collection.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-junction-limits.json',import.meta.url),'utf8'));
const state=row=>({...row.transport,segments:new Map(row.transport.segments),paths:new Map(row.transport.paths)});
test('junction limits match original polygon/tag traversal and prepared arc lookup',()=>{
  assert.equal(source.cases.length,58);
  source.cases.forEach((row,i)=>{
    const before=structuredClone(row),result=nativeZoningJunctionMarkers(row.expectedEdge,{roadKey:row.roadKey,side:row.options.side,junctions:row.junctions});
    assert.deepEqual(result,row.expected.requested,'native junction '+i);assert.deepEqual(row,before);
  });
});
test('junction-derived markers drive the original classification and frontage geometry',()=>{
  for(const [i,row] of source.cases.entries()){
    const options={...row.options,roadKey:row.roadKey,junctions:row.junctions,bounds:[-2048,-2048,-1000,2048,2048,1000],stride:8,depth:128},expected=row.expected.rangeWalk;
    if(expected.knownNativeDefect){assert.throws(()=>nativeZoningRoadRangeFrontage(state(row),row.pathIndex,options),/converge/);continue;}
    const result=nativeZoningRoadRangeFrontage(state(row),row.pathIndex,options);
    assert.deepEqual(result.range,{start:expected.start,end:expected.end,sections:expected.sections},'junction schedule '+i);
    assert.deepEqual(result.records,expected.records,'junction geometry '+i);
    assert.deepEqual(result.sections.map(r=>r.records),expected.sectionRecords,'junction section records '+i);
    for(const key of ['distance','startFraction','cursorDistance','marker'])assert.deepEqual(result[key],expected[key],'junction final '+i+' '+key);
  }
});
test('junction lookup uses planar distance and preserves last matching edge in source order',()=>{
  const row=source.cases.find(r=>r.junctions[0]?.edgeRoadKeys.every(key=>key===0)&&r.junctions[0].points.length===4),options={roadKey:row.roadKey,side:row.options.side,junctions:structuredClone(row.junctions)};
  for(const node of options.junctions)for(const p of node.points)p[2]+=100000;
  assert.deepEqual(nativeZoningJunctionMarkers(row.expectedEdge,options),row.expected.requested);
  const n=options.junctions[0];n.edgeRoadKeys=[0,99,99,99];
  assert.deepEqual(nativeZoningJunctionMarkers(row.expectedEdge,options).start,row.expected.requested.start,'last wraparound match must retain the same chosen vertex');
});
test('malformed or ambiguous junction inputs fail before any persistent allocation',()=>{
  const row=source.cases[0],options={roadKey:row.roadKey,side:row.options.side,junctions:row.junctions};
  assert.throws(()=>nativeZoningJunctionMarkers(row.expectedEdge,{...options,junctions:[]}),/inputs/);
  assert.throws(()=>nativeZoningJunctionMarkers(row.expectedEdge,{...options,junctions:[{points:[[0,0,0]],edgeRoadKeys:[]},null]}),/polygon/);
  assert.throws(()=>nativeZoningRoadRangeFrontage(state(row),row.pathIndex,{...row.options,...options,requestedStart:{piece:0,parameter:0}}),/Ambiguous/);
});
