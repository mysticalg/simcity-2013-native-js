import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCommitCarUnitPose,nativeCommitCarUnitQueue,nativeCommitCarUnitStorage} from '../src/car-unit-pose-commit.js';
import {nativeCarQueueRecordView} from '../src/car-queue-record.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-unit-pose-commit.json',import.meta.url)));
function setup(input,raw=false){
 const r=structuredClone(input),calls=[],actor={flags:r.flags,curve:r.curve,sourceReference:[11,19],sourceDefinition48:77,sourceInstance54:9},unit={frame:r.frame},common={position:[11,22,33],direction:[1,0,0]},record={agentId:7,previousParameter:r.previousParameter,nextParameter:r.nextParameter,previousLane:.25,nextLane:r.nextLane},scene={graph:{paths:[null,null,{nodeRecord:0}],pathBindings:[{connectionType:0}]}};
 const p={getActor:id=>{calls.push(['actor',id]);return actor;},unitForReference:ref=>{calls.push(['unit',ref]);return r.unitExists?unit:null;},resolveUnitSceneForUnit(value,def,instance){assert.equal(value,unit);calls.push(['scene',def,instance]);return r.sceneExists?scene:null;},getCommon:id=>{assert.equal(id,7);return common;}},state={identity30:r.identity30,leftHandTraffic:r.leftHandTraffic,roadStyles:[{laneCount:r.laneCount,width:r.width,offset:r.offset}]};
 let queue,view=record;if(raw){const bits=n=>{const b=new DataView(new ArrayBuffer(4));b.setFloat32(0,n,true);return b.getUint32(0,true);};queue=[[bits(record.previousParameter),bits(record.nextParameter),bits(record.previousLane),bits(record.nextLane),7]];view=nativeCarQueueRecordView(queue[0]);}
 return {r,state,actor,unit:r.unitExists?unit:null,record:view,p,queue,snapshot:()=>({position:common.position,direction:common.direction,record:[view.previousParameter,view.nextParameter,view.previousLane,view.nextLane,view.agentId],calls})};
}
test('private pose writes and pending cursors match 384 complete original executions with real normalization/frame kernels',()=>{
 for(const[index,row]of fixture.cases.entries()){const v=setup(row.input);nativeCommitCarUnitPose(v.state,v.actor,v.record,v.unit,2,v.r.direction,v.p);assert.deepEqual(v.snapshot(),row.pose,`original private pose ${index}`);}
});
test('whole private queue and raw storage preserve original actor/unit/scene lookup order and in-place cursor commitment',()=>{
 for(const[index,row]of fixture.cases.entries())for(const raw of[false,true]){const v=setup(row.input,raw);if(raw)nativeCommitCarUnitStorage(v.state,v.queue,2,v.r.direction,v.p);else nativeCommitCarUnitQueue(v.state,[v.record],2,v.r.direction,v.p);assert.deepEqual(v.snapshot(),row.queue,`original private queue ${index}/${raw}`);}
});
