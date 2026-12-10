import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarQueueRecordView} from '../src/car-queue-record.js';
import {nativeDestroyPedestrianActor} from '../src/pedestrian-completion.js';
import {nativeConstructPedestrianPrivateSource,nativePreparePrivatePedestrianProfiles,nativeCompactPrivatePedestrianQueues,nativeMovePrivatePedestrianQueues,nativePedestrianPrivateMotionMode,nativePedestrianPrivateProfile,nativePreparePedestrianMetadataStop} from '../src/pedestrian-private-world.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-private-pedestrian-world.json',import.meta.url)));
test('walker actor destruction matches64 whole original hash-unlink/free operations without Vehicle callbacks',()=>{
 for(const row of source.erasures){
  const actors=new Map(row.keys.map(id=>[id,{id}]));nativeDestroyPedestrianActor({actors},row.target);
  assert.deepEqual([...actors.keys()].sort((a,b)=>a-b),row.expected.keys);assert.equal(actors.size,row.expected.count);
  assert.deepEqual(row.expected.freed,row.keys.includes(row.target)?[row.target]:[]);assert.equal(row.expected.lookupId,-1);
 }
});
test('fresh source vectors/mode and256 whole metadata, motion-mode and stop consumers preserve native ownership',()=>{
 const fresh=nativeConstructPedestrianPrivateSource();
 for(const [i,key,stride]of [[0,'pathRows',36],[1,'metadata',16],[2,'waiting',4]])assert.equal(fresh[key].length,(source.fresh.vectorWords[i][1]-source.fresh.vectorWords[i][0])/stride);
 assert.equal(fresh.motionMode,source.fresh.motionMode);
 for(const [index,row]of source.primitives.entries()){
  const value=structuredClone(row.input),calls=[],actor={flags:value.private?0x5000000:0,sourceReference:value.reference,field130:value.actorProfile,maxSpeed144:value.maxSpeed};
  assert.equal(nativePedestrianPrivateProfile(value.metadata),row.expected.profile,'original metadata priority '+index);
  assert.equal(nativePedestrianPrivateMotionMode({sourceStates:new Map([[7,{motionMode:value.motionMode}]])},actor),row.expected.motionMode,'original mode lookup '+index);
  nativePreparePedestrianMetadataStop({position:value.position},actor,value.metadata,{metadataPosition(id){calls.push(['position',id]);return value.points[id];}});
  assert.equal(actor.maxSpeed144,row.expected.maxSpeed,'original stop volume '+index);assert.deepEqual(calls,row.expected.calls);
 }
});
test('private profile/compaction/motion owners match128 original phase compositions and canonical state writes',()=>{
 for(const [index,row]of source.cases.entries()){
  const value=structuredClone(row.input),calls=[],steps=new Map(),actors=new Map(Object.entries(value.actors).map(([id,actor])=>[Number(id),actor])),commons=new Map(Object.entries(value.commons).map(([id,common])=>[Number(id),common]));
  const privateSource={...nativeConstructPedestrianPrivateSource(),pathRows:value.rows};
  const world={actors,handler:{records:commons},unitPathState:{sourceStates:new Map([[7,privateSource]])},commonCount:()=>value.commonCount,
   privateMotionRawRecord(actor){return privateSource.pathRows[actor.encodedPath88>>1]?.queues[actor.encodedPath88&1]?.[actor.queueIndex6c]??null;},
   privateMotionRecord(actor){const raw=this.privateMotionRawRecord(actor);return raw===null?null:nativeCarQueueRecordView(raw);},
   stepPrivateRecord(id,delta){const actor=actors.get(id);calls.push(['step',id,delta,actor.queueIndex6c]);const stage=steps.get(id)??0;steps.set(id,stage+1);return stage===0&&value.repeat?Math.fround(delta*.25):0;},
  };
  const p={isUnitValid(slot){calls.push(['valid',slot]);return true;},resolveUnitScene(reference,definition,instance){calls.push(['scene',reference[0],definition,instance]);return value.missingScene?null:{graph:{}};},releasePrivateSource(id){calls.push(['release',id]);},keepExpiredPedestrian(id){calls.push(['expired',id]);return value.keepExpired;},sinkForIndex(sink){calls.push(['sink',sink]);return{properties:{get:()=>({type:1,flags:0,value:value.sinkByte})}};}};
  nativePreparePrivatePedestrianProfiles(world,p);nativeCompactPrivatePedestrianQueues(world,p);nativeMovePrivatePedestrianQueues(world,value.delta,p);
  const actual={actors:Object.fromEntries([...actors].map(([id,actor])=>[id,{flags:actor.flags,queueIndex6c:actor.queueIndex6c,field154:actor.field154,field158:actor.field158,flag5c:actor.flag5c}])),elapsed:Object.fromEntries([...commons].map(([id,common])=>[id,common.elapsed])),queues:privateSource.pathRows.map(row=>row.queues),calls};
  assert.deepEqual(actual,row.expected,'original private phases '+index);
 }
});
