import {nativeVehicleIntegrateSpeed} from './vehicle-speed-integration.js';
import {nativeLaneDistanceAt,nativeLaneParameterAt} from './lane-distance.js';
import {nativeGraphNextAuthoredPath} from './graph-path-ring.js';
import {nativeGraphPathCurve} from './graph-construction.js';
import {nativeVehicleQueueInsertion} from './vehicle-queue-insert.js';
import {nativeVehicleAdvanceFurther} from './vehicle-advance-further.js';
import {nativeCarQueueRecordView} from './car-queue-record.js';
import {nativeCommitCarUnitPose} from './car-unit-pose-commit.js';
import {nativeAttemptCarArrival} from './car-arrival.js';
import {nativeReleaseCarRouteReservations} from './car-actor-preparation.js';
import {nativeInitializeCarSink} from './car-actor-initialization.js';
import {nativeCarAttachToSource} from './car-source-attachment.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original inbound unit consumer required: '+key);return p[key](...args);};
const boolean=value=>{if(typeof value!=='boolean')throw Error('Original inbound unit Boolean required');return value;};
const bits=n=>{const b=new DataView(new ArrayBuffer(4));b.setFloat32(0,n,true);return b.getUint32(0,true);};
// Complete 00720920. Release before selecting the first candidate with a
// positive route count; mark the old queue before reattaching at its source.
// A successful retry invalidates only cached path WORDS, preserving bytes.
export function nativeRetargetCarInbound(record,actor,common,p){
 if(p?.releaseReservations!==undefined)call(p,'releaseReservations',actor,common);else nativeReleaseCarRouteReservations(actor,common,p);
 if(!Array.isArray(common?.candidates)||common.candidates.length>100000||!common.candidates.every(signed))throw Error('Original inbound candidate sinks required');
 common.sinkIndex=-1;const candidates=common.candidates,count=candidates.length;
 for(let i=0;i<count;i++){const sink=candidates[i],context=call(p,'contextForSink',sink,true);if(!signed(context?.capacity30))throw Error('Original inbound route destination count required');if(context.capacity30>0){common.sinkIndex=sink;if(p.initializeSink!==undefined)call(p,'initializeSink',actor,common,record.agentId);else nativeInitializeCarSink(actor,common,record.agentId,p);break;}}
 const id=record.agentId;record.agentId=-1;
 if(common.sinkIndex>=0){
  const unit=call(p,'unitForReference',actor.sourceReference),source=unit===null?call(p,'transactionUnitIndex',id,16):actor.sourceReference?.[0];
  if(!signed(source))throw Error('Original inbound source reference required');
  const attached=p.reattachSource!==undefined?boolean(call(p,'reattachSource',common,id,source)):nativeCarAttachToSource(common,id,source,-1,1,true,true,p);
  if(attached){if(!Array.isArray(actor.rows)||actor.rows.length!==12)throw Error('Original inbound retry cache required');for(const row of actor.rows)row[0]=-1;actor.currentSpeed=0;actor.flags=0x02000000;return;}
 }
 call(p,'requestRemoval',id);
}
function enqueue(state,actor,common,record,path,p){
 const source=state.sourceStates?.get(actor.sourceReference?.[0]);if(source===undefined)return;
 const queue=source.pathRows?.[path]?.queues?.[0];if(!Array.isArray(queue))throw Error('Original inbound successor queue required');
 const copied=[bits(record.nextParameter),bits(-1),bits(record.previousLane),bits(record.previousLane),record.agentId>>>0];
 if(p.enqueueUnitPath!==undefined)call(p,'enqueueUnitPath',queue,copied,actor,common);
 else{
  const result=nativeVehicleQueueInsertion({records:queue,record:copied,flags:actor.flags,storedContext:actor.backupEntry60,displayContext:common.entryIndex,pathIndex:-1});
  if(result.sceneChanges.length)call(p,'applySceneChanges',result.sceneChanges);
  actor.flags=result.flags;actor.backupEntry60=result.storedContext;common.entryIndex=result.displayContext;if(result.inserted)queue.push(result.record);
 }
 common.queueIdentity=path*2;record.agentId=-1;
}
function finish(state,record,actor,common,unit,path,overflow,p){
 if(actor.flags&0x800){
  actor.flags=(actor.flags&0xfffff7ff)>>>0;call(p,'releaseCurve',actor);
  const current=actor.rows?.[0]?.[0],incoming=actor.rows?.[1]?.[0];if(!signed(current)||current<0||!signed(incoming)||incoming<0)throw Error('Original inbound public return cache required');
  const reference=state.primary?.[current>>1]?.endpointReferences?.[(current&1)^1];if(!word(reference))throw Error('Original inbound return road reference required');
  actor.flags=(actor.flags&0xffffcfff)>>>0;actor.angle194=0;
  const lane=call(p,'chooseReturnLane',record.agentId,actor,reference,0);if(!Number.isInteger(lane)||lane< -128||lane>127||!finite(actor.laneBias))throw Error('Original inbound return lane required');
  actor.laneBytes[0]=actor.laneBytes[1]=actor.laneBytes[2]=lane&255;record.previousLane=record.nextLane=f(f(actor.laneBias)+f(lane));
  const outputs={removeOld:false,queueIdentity:-1};
  if(p.advancePublic!==undefined)call(p,'advancePublic',{agent:actor,record,outputs},incoming>>1,incoming&1,overflow);else nativeVehicleAdvanceFurther({agent:actor,record,outputs},incoming>>1,incoming&1,overflow,p.publicContinuation);
  common.queueIdentity=outputs.queueIdentity;record.agentId=-1;return;
 }
 if(!(actor.flags&0x10000000)){if(p.commitUnitPose!==undefined)call(p,'commitUnitPose',actor,record,unit,path,0);else nativeCommitCarUnitPose(state,actor,record,unit,path,0,p);}
 const arrived=p.attemptArrival!==undefined?boolean(call(p,'attemptArrival',actor,common,record.agentId)):nativeAttemptCarArrival(actor,common,record.agentId,p);
 if(arrived)record.agentId=-1;else actor.flags=(actor.flags|0x10000000)>>>0;
}
// Complete 0072d3d0 control. Queue ownership, target/scene lifetime, native
// retry/pose/arrival and authored continuation remain real consumers. The
// source deliberately asks continuation from ORIGINAL path on each overflow
// iteration; advancing that query's path would change its overshoot behavior.
export function nativeMoveCarInboundUnitQueue(state,records,path,p){
 if(!Array.isArray(records)||records.length>100000||!signed(path)||path<0||!finite(state?.delta)||state.delta<0)throw Error('Original inbound unit movement queue required');
 const count=records.length;
 for(let i=0;i<count;i++){
  const record=records[i];if(!signed(record?.agentId))throw Error('Original inbound queue identity required');if(record.agentId<0)continue;
  if(!finite(record.previousParameter)||!finite(record.nextParameter))throw Error('Original inbound queue cursor required');
  if(f(record.nextParameter)===-1){record.nextParameter=f(record.previousParameter);continue;}
  const actor=call(p,'getActor',record.agentId),common=call(p,'getCommon',record.agentId);if(!word(actor?.flags))throw Error('Original inbound actor flags required');
  const integrated=nativeVehicleIntegrateSpeed({...actor,acceleration:actor.acceleration,elapsed:common?.elapsed,delta:state.delta});Object.assign(actor,{currentSpeed:integrated.currentSpeed,stopCountdown:integrated.stopCountdown,stoppedTime:integrated.stoppedTime});common.elapsed=integrated.elapsed;
  const unit=call(p,'unitForReference',actor.sourceReference);
  if(unit===null||!(actor.flags&0x800)){
   actor.flags=(actor.flags&0xfffffffd)>>>0;let capacity=0;
   if(!Array.isArray(actor.reservations))throw Error('Original inbound reservation vector required');
   if(actor.reservations.length){const target=call(p,'reservationTarget',actor.reservations[0].key);if(!signed(target?.capacity))throw Error('Original inbound target capacity required');capacity=target.capacity;}
   if(capacity===0){if(p.retargetInbound!==undefined)call(p,'retargetInbound',record,actor,common);else nativeRetargetCarInbound(record,actor,common,p);continue;}
  }
  if(actor.flags&0x10000000){finish(state,record,actor,common,unit,path,0,p);continue;}
  if(actor.flags&1){
   if(f(actor.currentSpeed)<=2&&(actor.flags&16)){actor.flags=(actor.flags&0xffffffef)>>>0;actor.currentSpeed=0;finish(state,record,actor,common,unit,path,0,p);continue;}
   if(f(actor.currentSpeed)<=f(.1))actor.currentSpeed=0;
  }
  const scene=call(p,'resolveUnitSceneForUnit',unit,actor.sourceDefinition48,actor.sourceInstance54);
  if(scene===null){if(p.retargetInbound!==undefined)call(p,'retargetInbound',record,actor,common);else nativeRetargetCarInbound(record,actor,common,p);continue;}
  const travel=f(f(state.delta)*f(actor.currentSpeed));if(travel<=0)continue;
  const table=scene.pathSamples?.[path];let step=nativeLaneParameterAt(table,f(nativeLaneDistanceAt(table,record.previousParameter,0)+travel),0);record.nextParameter=step.parameter;
  if(step.overflow<=0)continue;
  let next=path,iterations=0,terminal=false;
  while(step.overflow>0){
   if(++iterations>100000)throw Error('Original inbound traversal exceeds browser bound');
   next=nativeGraphNextAuthoredPath(scene.graph,path,1);if(next===-1){terminal=true;break;}
   step=nativeLaneParameterAt(scene.pathSamples[next],step.overflow,0);record.nextParameter=step.parameter;
   if(step.overflow===0)actor.curve=nativeGraphPathCurve(scene.graph,next);
  }
  if(terminal){finish(state,record,actor,common,unit,path,step.overflow,p);continue;}
  if(next!==path)enqueue(state,actor,common,record,next,p);
 }
}
export function nativeMoveCarInboundUnitStorage(state,queue,path,p){if(!Array.isArray(queue))throw Error('Original inbound raw storage required');return nativeMoveCarInboundUnitQueue(state,queue.map(nativeCarQueueRecordView),path,p);}
