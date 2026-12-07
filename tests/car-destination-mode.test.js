import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarTargetHasPath,nativeCarTargetArrivalMode,nativeCarSinkArrivalMode,nativeCarEnterTargetUnit} from '../src/car-destination-mode.js';
import {nativeCarAdmissionProperties} from '../src/car-admission-properties.js';
import {nativeUnitPathProperties} from '../src/unit-path-loader.js';
const json=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url))),fixture=json('tests/fixtures/native-car-source-attachment.json');
const properties=values=>values===null?null:{get:key=>values[key]??null};
test('four destination mode predicates match 128 complete original executions with actual typed storage',()=>{
 assert.equal(fixture.destinationModeCases.length,32);
 for(const[index,row]of fixture.destinationModeCases.entries())for(const[name,special,isTarget]of [['targetSpecial',true,true],['targetStop',false,true],['sinkSpecial',true,false],['sinkStop',false,false]]){
  const calls=[],r=row.input,p={unitForIndex:unit=>{calls.push(['unit',unit]);return r.unitExists?{properties:properties(r.unitProperties)}:null;}};
  const result=isTarget?nativeCarTargetArrivalMode({unitIndex:4},special,p):nativeCarSinkArrivalMode({properties:properties(r.sinkProperties)},special);
  assert.deepEqual({result,calls},row.expected[name],`original destination mode ${index}/${name}`);
 }
});
test('target-unit entry composes real attachment and preserves the original unconditional success return in 12 original cases',()=>{
 assert.equal(fixture.targetEntryCases.length,12);
 for(const[index,row]of fixture.targetEntryCases.entries()){
  const r=row.input,calls=[],actor={target44:42,sourceInstance54:0},common={sinkIndex:3,position:[9,8,7],direction:[6,5,4]},instances=[];instances[r.ordinal]=r.target;
  const unit={ruleInstances:instances},p={unitForIndex:id=>{calls.push(['unit',id]);return unit;},getBaseActor:id=>{calls.push(['actor',id]);return actor;},attachUnitGeometry(kind,value,id,source,sink,arg4,prepare,car){assert.equal(value,unit);assert.equal(car,actor);calls.push(['geometry',source,sink,arg4,prepare]);kind.value=r.kind;car.sourceInstance54=123;return r.attached;},commitAttachedPose(car,id,mode,kind){assert.equal(car,actor);calls.push(['commit',id,mode,kind]);car.sourceInstance54=456;}};
  const result=nativeCarEnterTargetUnit(common,2,{unitIndex:4,ruleIndex:r.ordinal},p);
  assert.deepEqual({result,calls,target44:actor.target44,marker:actor.sourceInstance54,position:common.position,direction:common.direction},row.expected,`original unit entry ${index}`);
 }
});
test('target path support reuses the complete native predicate instead of assuming every registered job has a private path',()=>{
 const source=json('assets/traffic/unit-paths.json'),asset=source.assets['b5923139-a8a8d19e'];
 const p={unitForIndex:()=>({properties:nativeUnitPathProperties(source,asset.visualResource)}),sinkForIndex:()=>({identity:0x1bb6f93b})};
 assert.equal(nativeCarTargetHasPath(11,0,true,p),false);
});
test('recovered installed target and sink arrival fields remain covered when absent or inherited',()=>{
 const source=json('assets/traffic/car-admission-properties.json');assert.deepEqual(source.missing,[]);
 const target={properties:nativeCarAdmissionProperties(source,'units','b5923139-a8a8d19e','visualResource')};
 assert.equal(nativeCarTargetArrivalMode({unitIndex:11},true,{unitForIndex:()=>target}),false);
 assert.equal(nativeCarTargetArrivalMode({unitIndex:11},false,{unitForIndex:()=>target}),false);
 const sink={properties:nativeCarAdmissionProperties(source,'sinks','9584ae26','visual')};assert.equal(nativeCarSinkArrivalMode(sink,true),true);assert.equal(nativeCarSinkArrivalMode(sink,false),true);
 assert.throws(()=>nativeCarTargetArrivalMode({unitIndex:11},true,{unitForIndex:()=>({})}),/properties required/);
});
