import {nativeVehicleCompactQueue} from './vehicle-queue-compaction.js';
import {nativeCarQueueRecordView} from './car-queue-record.js';
import {nativeGraphNextAuthoredPath} from './graph-path-ring.js';
import {nativePedestrianPrivateBoundary,nativeReleasePedestrianPrivateSource} from './pedestrian-private-boundary.js';
import {nativePedestrianPathStyleIndex,nativePedestrianPathWidth} from './pedestrian-path-dimensions.js';
import {nativeInitializePedestrianSinkFlag} from './pedestrian-admission.js';
import {nativeAdvanceTransportLifetime} from './transport-lifetime-advance.js';
import {nativePedestrianOrdinaryTuning} from './pedestrian-tuning.js';
const f=Math.fround,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,index=n=>Number.isInteger(n)&&n>=0&&n<=0x7fffffff,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original private walker consumer required: '+key);return p[key](...args);};
function queue(row){if(!Array.isArray(row)||row.length>100000||row.some(record=>!Array.isArray(record)||record.length!==5||!record.every(word)))throw Error('Original private walker raw queue required');return row;}
//7302E0's fresh hash value: three empty vectors and its explicit mode3 at
//payload+30 (node+34). Only represented, initialized logical fields are added.
export function nativeConstructPedestrianPrivateSource(){return{pathRows:[],metadata:[],waiting:[],motionMode:3};}
//Complete73EA30. Missing-source lookup returns3; an existing source owns its
//actual mode. Private source reference word0 is the original map key.
export function nativePedestrianPrivateMotionMode(state,actor){
 if(!word(actor?.flags)||!(state?.sourceStates instanceof Map))throw Error('Original private walker motion registry required');
 if(!(actor.flags&0x5000000))return 3;
 const slot=actor.sourceReference?.[0];if(!word(slot))throw Error('Original private walker source slot required');
 const source=state.sourceStates.get(slot);if(source===undefined)return 3;
 if(!Number.isInteger(source.motionMode)||source.motionMode< -0x80000000||source.motionMode>0x7fffffff)throw Error('Original private walker source motion mode required');return source.motionMode;
}
//Complete738830 priority scan over the source's actual sixteen-byte rows.
export function nativePedestrianPrivateProfile(metadata){
 if(!Array.isArray(metadata)||metadata.some(row=>!Array.isArray(row)||row.length!==4||!row.every(word)))throw Error('Original private walker metadata vector required');
 let mode=0;
 for(const row of metadata){if(row[1]===0x5070da2d)mode=1;else if(row[1]===0xea357d4c){if(mode!==1)mode=2;}else if(row[1]===0x9e705c66&&mode!==1&&mode!==2)mode=3;}
 return mode;
}
//7388A0's special stop volumes. Ordinary profile0 returns without consulting
//metadata positions, matching the real fresh-source constructor branch.
export function nativePreparePedestrianMetadataStop(common,actor,metadata,p){
 if(actor.field130!==3)return;
 const view=new DataView(new ArrayBuffer(4));
 for(const row of metadata){
  if(row[1]!==0x9e705c66)continue;const point=call(p,'metadataPosition',row[0]);if(!Array.isArray(point)||point.length!==3||!point.every(finite)||!Array.isArray(common.position)||common.position.length!==3||!common.position.every(finite))throw Error('Original metadata stop and common positions required');
  view.setUint32(0,row[3],true);const radius=view.getFloat32(0,true),x=f(f(point[0])-f(common.position[0])),y=f(f(point[1])-f(common.position[1])),z=f(f(point[2])-f(common.position[2]));
  if(f(f(f(z*z)+f(x*x))+f(y*y))<f(radius*radius))actor.maxSpeed144=0;
 }
}
function sourceFor(world,actor){return world.unitPathState.sourceStates.get(actor.sourceReference?.[0]);}
function clearSource(world,actor,record,id,p){
 //Walker virtual+114 is83C710 (fallback then old private removal), not a
 //core completion request. The caller subsequently marks this old row.
 if(p.releasePrivateSource!==undefined)call(p,'releasePrivateSource',id);else nativeReleasePedestrianPrivateSource(world.handler.records.get(id),id,p);
 actor.flags=(actor.flags&0xfaffffff)>>>0;actor.field154=0;actor.field158=-1;record.agentId=-1;
}
//Complete742F40's existing private-row transfer.70E180 copies all five words
//before the old row receives its negative marker, including same-frame moves.
export function nativeReversePrivatePedestrian(world,common,actor,record,path,direction){
 if(actor.target44===-1&&(actor.flags&0x4000000))return;
 const reverse=direction^1;actor.flags=((actor.flags&0xfaffffff)+((reverse!==0?0x3000000:0)+0x1000000))>>>0;
 const source=sourceFor(world,actor);if(source===undefined)return;
 const destination=queue(source.pathRows[path]?.queues?.[reverse]),raw=world.privateMotionRawRecord(actor);if(raw===null)return;
 destination.push([...raw]);actor.queueIndex6c=destination.length-1;record.agentId=-1;
 const previous=actor.encodedPath88;actor.field8c=previous;actor.encodedPath88=previous^1;actor.field90^=1;common.queueIdentity=actor.encodedPath88;
}
//743020 and744C30, before each actual74E0C0 substep. Authored continuation
//uses the same private graph and queues; it does not create a fallback path.
export function nativePreparePrivatePedestrianRecord(world,common,actor,delta,p){
 if(f(delta)===0)return;
 let record=world.privateMotionRecord(actor);
 if(record!==null){const encoded=actor.encodedPath88,direction=encoded&1;if(actor.flags&(direction?0x1000000:0x4000000)){
  nativeReversePrivatePedestrian(world,common,actor,record,encoded>>1,direction);actor.flags=(actor.flags|0x10000000)>>>0;
 }}
 record=world.privateMotionRecord(actor);if(record===null||!actor.field12c)return;
 const encoded=actor.encodedPath88,path=encoded>>1,direction=encoded&1,oldIndex=actor.queueIndex6c,source=sourceFor(world,actor);actor.field12c=0;
 const scene=call(p,'resolveUnitScene',actor.sourceReference,actor.sourceDefinition48,actor.sourceInstance54);
 if(scene===null){clearSource(world,actor,record,record.agentId,p);return;}
 const next=nativeGraphNextAuthoredPath(scene.graph,path,direction^1);if(next<0)return;
 const parameter=direction?Math.max(f(f(record.nextParameter)+1),1):Math.min(f(f(record.nextParameter)-1),0);
 record.previousParameter=record.nextParameter=parameter;actor.field8c=encoded;actor.field90=actor.encodedPath88=next*2|direction;common.queueIdentity=actor.encodedPath88;
 const destination=queue(source.pathRows[next]?.queues?.[direction]),old=queue(source.pathRows[path]?.queues?.[direction])[oldIndex];destination.push([...old]);actor.queueIndex6c=destination.length-1;old[4]=0xffffffff;
}
//7490E0 valid-source branch, including original70FF20 compaction and73EA90
//per-actor bit28 clear. Invalid source destruction remains an actual service.
export function nativeCompactPrivatePedestrianQueues(world,p=world.providers){
 for(const[slot,source]of world.unitPathState.sourceStates){
  const valid=call(p,'isUnitValid',slot);if(typeof valid!=='boolean')throw Error('Original private source validity Boolean required');
  if(!valid){if(source.pathRows.some(row=>row.queues.some(q=>q.length)))call(p,'removeInvalidPrivateSource',slot,source);world.unitPathState.sourceStates.delete(slot);continue;}
  for(const row of source.pathRows)for(const records of row.queues){
   queue(records);if(!records.length)continue;nativeVehicleCompactQueue(records);
   for(const raw of records){const actor=world.actors.get(raw[4]|0);if(actor)actor.flags=(actor.flags&0xefffffff)>>>0;}
  }
 }
}
//7478E0 ordinary profile selection. Empty source metadata selects0 through
//the original738830 scan; it is not an unconditional profile override.
export function nativePreparePrivatePedestrianProfiles(world,p=world.providers){
 for(const[slot,source]of world.unitPathState.sourceStates){
  const valid=call(p,'isUnitValid',slot);if(typeof valid!=='boolean')throw Error('Original private profile source validity required');if(!valid)continue;
  const paths=source.pathRows.length;
  for(let path=0;path<paths;path++)for(let direction=0;direction<2;direction++){
   const records=queue(source.pathRows[path].queues[direction]),count=records.length;
   for(let i=0;i<count;i++){
    const id=records[i][4]|0;if(id<0)continue;const actor=world.actors.get(id);if(!actor)continue;
    const mode=nativePedestrianPrivateProfile(source.metadata);if(mode===actor.field130)continue;
    const common=world.handler.records.get(id);if(mode===0&&actor.field68===0){actor.field130=0;actor.field14c=f(f(common.elapsed)-f(nativePedestrianOrdinaryTuning.changeTimingRange[0]));}
    else call(p,'setPrivateProfile',mode,common,actor,nativeCarQueueRecordView(records[i]),path,direction,source.metadata);
   }
  }
 }
}
//Complete83BD20 over the same genuine common/rule/core lifetime owner.
export function nativeRetainExpiredPedestrian(world,id,p=world.providers){
 const common=world.handler.records.get(id);
 if(!nativeAdvanceTransportLifetime(id,common,{...p,randomState:world.random}))return false;
 for(const sink of common.candidates){const context=call(p,'contextForSink',sink,true);if(context!==null&&context.capacity30>0){common.sinkIndex=sink;break;}}
 return true;
}
//Actual private path dimensions and boundary services consumed by74C9D0.
export function nativePrivatePedestrianIntegrationOwners(world,common,actor,p=world.providers){
 const path=actor.encodedPath88>>1,scene=call(p,'resolveUnitScene',actor.sourceReference,actor.sourceDefinition48,actor.sourceInstance54);
 if(scene===null)throw Error('Original moving private walker scene required');
 const styleProviders={...p,sourceForReference:reference=>world.unitPathState.sourceStates.get(reference[0])??null};
 const kind=nativePedestrianPathStyleIndex({publicProfiles:world.publicProfiles},actor,path,styleProviders),dimensions={styles:world.roadStyles,definitionCount:p.definitionCount,definitionForKind:p.definitionForKind};
 const length=scene.graph.pathLengths[path],width=nativePedestrianPathWidth(dimensions,actor,kind);if(!finite(length))throw Error('Original private walker path length required');
 return{length,width,profile:null,boundary:(record,path,direction)=>nativePedestrianPrivateBoundary(common,actor,record,path,direction,{...p,
  graphForActor:()=>scene.graph,releaseToPublic:id=>nativeReleasePedestrianPrivateSource(common,id,p),
 })};
}
//Complete74E690 ordinary attached queue traversal. It consumes only genuine
//source queues and actual started actors/common records; it never spawns one.
export function nativeMovePrivatePedestrianQueues(world,delta,p=world.providers){
 if(!finite(delta)||!(world?.actors instanceof Map)||!(world.unitPathState?.sourceStates instanceof Map))throw Error('Original private walker frame ownership required');delta=f(delta);
 const commonCount=world.commonCount();let moved=0;
 for(const source of world.unitPathState.sourceStates.values()){
  const paths=source.pathRows.length;
  for(let path=0;path<paths;path++)for(let direction=0;direction<2;direction++){
   const records=queue(source.pathRows[path].queues[direction]),count=records.length;
   for(let cursor=0;cursor<count;cursor++){
    const raw=records[cursor],id=raw[4]|0;if(id<0||id>=commonCount)continue;const actor=world.actors.get(id);if(!actor||!(actor.flags&0x5000000))continue;
    actor.queueIndex6c=cursor;if(actor.flags&0x10000000)continue;
    const record=nativeCarQueueRecordView(raw),scene=call(p,'resolveUnitScene',actor.sourceReference,actor.sourceDefinition48,actor.sourceInstance54);
    if(scene===null){clearSource(world,actor,record,id,p);continue;}
    const common=world.handler.records.get(id);if(!common||![common.elapsed,common.lifetime].every(finite))throw Error('Original private walker common lifetime required');common.elapsed=f(f(common.elapsed)+delta);
    if(common.elapsed>f(common.lifetime)){
     const keep=p.keepExpiredPedestrian!==undefined?call(p,'keepExpiredPedestrian',id):nativeRetainExpiredPedestrian(world,id,p);if(typeof keep!=='boolean')throw Error('Original expired walker retention Boolean required');if(!keep){record.agentId=-1;continue;}nativeInitializePedestrianSinkFlag(actor,common.sinkIndex,p);
    }
    nativePreparePedestrianMetadataStop(common,actor,source.metadata,p);
    let remaining=delta;
    while(remaining>0){
     if(!(actor.flags&0x5000000))break;nativePreparePrivatePedestrianRecord(world,common,actor,remaining,p);
     if(!(actor.flags&0x5000000)||actor.queueIndex6c<0)break;
     remaining=world.stepPrivateRecord(id,remaining,{motionMode:actual=>nativePedestrianPrivateMotionMode(world.unitPathState,actual),integrationOwners:actual=>nativePrivatePedestrianIntegrationOwners(world,common,actual,p)});
    }
    moved++;
   }
  }
 }
 return moved;
}
