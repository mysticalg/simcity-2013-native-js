import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeVehicleClassifyNodeTurn,nativeVehicleClassifyPath,nativeVehicleRequiresCurveTransition,nativeVehicleNodeTransitionByte,nativeVehicleTransitionByte,nativeVehicleRouteGeometryProviders} from '../src/vehicle-route-geometry.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-route-geometry.json',import.meta.url)));
function setup(input){const r=structuredClone(input);return {r,state:{angleConstants:r.angleConstants,leftHandTraffic:r.leftHandTraffic,nodes:new Map(r.nodePresent?[[7,r.descriptor]]:[]),specialPaths:new Map(r.specialPaths),transitions:r.transitions,graph:r.graph}};}
test('junction turn classes and special-path metadata match 512 complete sets of original functions',()=>{
 assert.equal(source.cases.length,512);assert.ok(source.scope.includes('CONTROLLED INPUTS'));
 for(const[index,row]of source.cases.entries()){
  const {r,state}=setup(row.input),before=structuredClone(state),p=nativeVehicleRouteGeometryProviders(state);
  for(const[name,value]of Object.entries({turn:nativeVehicleClassifyNodeTurn(state,r.descriptor,r.previous,r.next),classification:p.classifyPath(r.node,r.previous,r.next),requiresCurve:Number(p.requiresCurveTransition(r.previous)),nodeTransition:nativeVehicleNodeTransitionByte(state,r.descriptor,r.previous,r.next),transition:p.transitionByte(r.node,r.previous,r.next)}))assert.equal(value,row.expected[name].value,`${index} original ${name}`);
  assert.deepEqual(state,before,'queries must not insert records or modify graph metadata');
 }
});
test('native terminal retry, absent node and special registry cases retain their separate meanings',()=>{
 const empty={nodes:new Map(),specialPaths:new Map(),transitions:[]};
 assert.equal(nativeVehicleClassifyPath(empty,7,1,-1),9);assert.equal(nativeVehicleClassifyPath(empty,7,1,1),8);assert.equal(nativeVehicleClassifyPath(empty,7,1,2),3);
 assert.equal(nativeVehicleRequiresCurveTransition(empty,1),false);assert.equal(nativeVehicleTransitionByte(empty,7,1,1),1);assert.equal(nativeVehicleTransitionByte(empty,7,1,2),0);
 empty.specialPaths.set(1,7);empty.specialPaths.set(2,8);empty.transitions.push({first:7,second:8,kind:0xe816f049},{first:7,second:8,kind:0x3eb432});assert.equal(nativeVehicleTransitionByte(empty,7,1,2),3,'first source record wins');assert.equal(nativeVehicleTransitionByte(empty,7,2,1),0,'transition-pair lookup is directional');
});
test('classification requires real node angles and constants when the native node registry contains a record',()=>{
 assert.throws(()=>nativeVehicleClassifyPath({nodes:new Map([[7,{}]])},7,1,2),/angles/);
 assert.throws(()=>nativeVehicleClassifyPath({nodes:new Map([[7,null]])},7,1,2),/registered route node/);
 assert.throws(()=>nativeVehicleRequiresCurveTransition({},1),/registry/);
});
