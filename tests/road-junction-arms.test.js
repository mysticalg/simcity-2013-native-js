import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeOrientedUnitAngle,collectNativeJunctionArms,layoutNativeJunctionArms} from '../src/road-junction-arms.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-junction-arms.json',import.meta.url),'utf8'));
test('four-slot arm layout matches 254 complete original sorting and layout executions',()=>{
  assert.equal(source.layouts.length,254);
  for(const [i,row] of source.layouts.entries())assert.deepEqual(layoutNativeJunctionArms(row.angles,row.constants),row.expected,'native arm layout '+i);
});
test('oriented unit-angle body matches original instructions with supplied acos math interface',()=>{
  for(const [i,row] of source.angles.entries())assert.equal(nativeOrientedUnitAngle(row.a,row.b,row.orientation,{fullTurn:row.fullTurn}),row.expected,'native angle '+i);
});
test('connected segment tangents, endpoint reversal and full layout match 50 original pipelines',()=>{
  assert.equal(source.collections.length,50);
  for(const [i,row] of source.collections.entries()){
    const s={...row.transport,segments:new Map(row.transport.segments)},before=structuredClone(s),arms=collectNativeJunctionArms(s,row.connections,row.options);
    assert.deepEqual(arms,row.expected.arms,'native tangent/angle collection '+i);assert.deepEqual(layoutNativeJunctionArms(arms.map(a=>a.angle),row.options.angleConstants),row.expected.layout,'native collected layout '+i);assert.deepEqual(s,before);
  }
});
test('runtime angle globals must be supplied and unsupported connected-arm counts are explicit',()=>{
  const row=source.collections.at(-1),s={...row.transport,segments:new Map(row.transport.segments)};
  assert.throws(()=>layoutNativeJunctionArms([0,1]),/constants/);assert.throws(()=>collectNativeJunctionArms(s,row.connections,{...row.options,angleConstants:null}),/constants/);
  assert.throws(()=>collectNativeJunctionArms(s,[0,1,2,3,4],row.options),/arm inputs/);
  s.segments.get(0).startTangent=-1;assert.throws(()=>collectNativeJunctionArms(s,[0],row.options),/tangent/);
});
