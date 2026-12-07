import {nativeVehicleIntegrateSpeed} from './vehicle-speed-integration.js';
import {nativeLaneDistanceAt,nativeLaneParameterAt,nativeLaneCurveSamples} from './lane-distance.js';
import {nativeGraphNextAuthoredPath} from './graph-path-ring.js';
import {nativeGraphPathCurve} from './graph-construction.js';
import {nativeCarSpawnDirection} from './car-spawn-direction.js';
import {nativeCarOrdinaryRoadDirection} from './car-road-direction.js';
import {nativeCarFindViableRoad} from './car-viable-road.js';
import {nativeCarFindRoadBlocker,nativeCarCrossRoadBlocker,nativeCarOutsideLaneInterval} from './car-road-clearance.js';
import {nativeAdmitCarFromUnit} from './car-unit-road-admission.js';
import {nativeReleaseCarRouteReservations} from './car-actor-preparation.js';
import {nativeVehicleRouteRandomFraction} from './vehicle-route-random.js';
import {nativeVehicleCurvePoseSample} from './vehicle-pose-commit.js';
import {nativeCarQueueRecordView} from './car-queue-record.js';
import {nativeInitializeCarRouteCache} from './car-route-cache.js';
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),div=(a,b)=>f(a/b),sqrt=n=>f(Math.sqrt(n));
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,vector=p=>Array.isArray(p)&&p.length===3&&p.every(finite),byte=n=>n<<24>>24;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original unit departure consumer required: '+key);return p[key](...args);};
const curve=(state,path,p)=>p?.roadCurve?call(p,'roadCurve',path):nativeGraphPathCurve(state.roadGraph,path);
function style(state,path){const index=state.pathProfiles?.[path]?.styleIndex,value=state.roadStyles?.[index];if(!signed(index)||index<0||!signed(value?.laneCount))throw Error('Original departure road profile required');return value;}
function samples(state,path){if(!signed(path)||path<0||path>=(state.primary?.length??0))return null;return state.primary[path].samples;}
function readPath(actor,index){const value=actor.rows?.[index]?.[0];if(!Number.isInteger(value)||value< -32768||value>32767)throw Error('Original departure route word required');return value;}
const length=p=>sqrt(add(add(mul(p[2],p[2]),mul(p[1],p[1])),mul(p[0],p[0])));

// Geometry block of 0072e970, including the next-path/interval branch, exact
// lane side, initialized original RNG and curve sampling. No generic curve or
// guessed endpoint is substituted when original lane-bound data is absent.
export function nativeBuildCarRoadDepartureCurve(state,actor,common,path,direction,entry,overflow,providers){
 if(!vector(common?.position)||!vector(common.direction)||!finite(entry)||!finite(overflow)||typeof state.leftHandTraffic!=='boolean'||!word(state.identity30)||!Array.isArray(actor.laneBytes)||actor.laneBytes.length!==3)throw Error('Original departure curve state required');
 const start=common.position.map(f),startTangent=common.direction.map(f);if(state.identity30===0xcad37bd0)start[2]=sub(start[2],12);
 const lane=byte(actor.laneBytes[2]),outside=nativeCarOutsideLaneInterval(state.laneIntervals,path,direction,actor.field17c,lane),variation=f(.05),fraction=nativeVehicleRouteRandomFraction(state.curveRandom);
 actor.laneBias=f(fraction*(variation-(-variation))-variation+.5);
 const encoded=readPath(actor,1),current=encoded>>1===-1||(overflow<=0&&!outside);let targetPath=encoded>>1,targetDirection=encoded&1,parameter;
 if(current){
  actor.rows[1][0]=(path*2|direction)<<16>>16;targetPath=path;targetDirection=direction;parameter=f(entry);
 }else if(outside){
  parameter=state.laneTransitionParameters?.[targetPath]?.[targetDirection]?.[lane];if(!finite(parameter))throw Error('Original next-path lane transition parameter required');actor.field17c=f(parameter);
 }else{parameter=nativeLaneParameterAt(samples(state,targetPath),f(overflow),targetDirection).parameter;actor.field17c=parameter;}
 const pose=nativeVehicleCurvePoseSample(curve(state,targetPath,providers),parameter),end=pose.position,tangent=pose.direction;
 const px=tangent[1],py=f(-tangent[0]);
 // 0041d620 (next-path branch) includes the explicit zero z term; the
 // current-path branch computes only the two horizontal squares.
 const square=current?add(add(mul(py,py),mul(px,px)),f(1e-8)):add(add(add(mul(px,px),mul(py,py)),mul(0,0)),f(1e-8));
 const inverse=div(1,sqrt(square)),perpendicular=[mul(px,inverse),mul(py,inverse),mul(inverse,0)];
 const profile=style(state,targetPath);if(!finite(profile.width)||!finite(profile.offset))throw Error('Original departure lane width and offset required');
 const sign=targetDirection===0?1:-1,lateral=mul(mul(add(mul(add(lane,actor.laneBias),f(profile.width)),f(profile.offset)),state.leftHandTraffic?-1:1),sign);
 for(let axis=0;axis<3;axis++){end[axis]=add(mul(perpendicular[axis],lateral),end[axis]);tangent[axis]=mul(tangent[axis],sign);}
 const delta=end.map((n,axis)=>sub(n,start[axis])),chord=mul(length(delta),1.5),startRatio=div(chord,length(startTangent)),endRatio=div(chord,length(tangent)),scale=f(1/3);
 const startScale=mul(startRatio>1?1:startRatio,scale),endScale=mul(endRatio>1?1:endRatio,scale);
 actor.laneBytes[0]=actor.laneBytes[1]=actor.laneBytes[2];
 actor.curve=[start,start.map((n,axis)=>add(mul(startTangent[axis],startScale),n)),end.map((n,axis)=>sub(n,mul(tangent[axis],endScale))),end];
 actor.curveSamples=nativeLaneCurveSamples(actor.curve);
}

// Complete 0072e970 control. Native queue/common/actor ownership stays with
// callers. Scene lifetime, route-context lookup/initialization, enqueue and
// removal are explicit owners; defaults use recovered admission/clearance.
export function nativeMoveCarOutboundUnitQueue(state,records,path,providers){
 if(!Array.isArray(records)||records.length>100000||!signed(path)||path<0||!finite(state?.delta)||state.delta<0||!finite(state.distance2a4)||!word(state.identity30)||typeof state.leftHandTraffic!=='boolean'||!Array.isArray(state.roadGraph?.pathSlots))throw Error('Original outbound queue movement state required');
 const count=records.length;
 for(let index=0;index<count;index++){
  const record=records[index];if(!signed(record?.agentId))throw Error('Original outbound queue record required');if(record.agentId<0)continue;
  if(!['previousParameter','nextParameter','previousLane','nextLane'].every(key=>finite(record[key])))throw Error('Original outbound queue parameters required');
  if(record.nextParameter===-1){record.nextParameter=f(record.previousParameter);continue;}
  const id=record.agentId,actor=call(providers,'getActor',id);if(!word(actor?.flags))throw Error('Original outbound actor flags required');
  let sourceLost=false;
  const resolve=()=>{const scene=call(providers,'resolveUnitScene',actor.sourceReference,actor.sourceDefinition48,actor.sourceInstance54);if(scene!==null&&(!scene||typeof scene!=='object'))throw Error('Original resolved unit scene required');return scene;};
  if(actor.flags&2){if(resolve()!==null)continue;actor.flags=(actor.flags&0xfffffffd)>>>0;sourceLost=true;}
  const common=call(providers,'getCommon',id),integrated=nativeVehicleIntegrateSpeed({flags:actor.flags,currentSpeed:actor.currentSpeed,targetSpeed:actor.targetSpeed,speedChange:actor.speedChange,acceleration:actor.attribute34,delta:state.delta,elapsed:common.elapsed,stopCountdown:actor.stopCountdown,stoppedTime:actor.stoppedTime});
  common.elapsed=integrated.elapsed;actor.currentSpeed=integrated.currentSpeed;actor.stopCountdown=integrated.stopCountdown;actor.stoppedTime=integrated.stoppedTime;
  let merge=false;
  if((actor.flags&1)&&actor.currentSpeed<2){actor.currentSpeed=0;if(actor.flags&16){actor.flags=(actor.flags&0xffffffef)>>>0;merge=true;}}
  if(!merge&&!sourceLost){
   const scene=resolve();if(scene!==null){
    let travel=mul(state.delta,actor.currentSpeed);if(travel<=0)continue;
    if(actor.flags&0x800000){const step=nativeLaneParameterAt(actor.curveSamples,add(nativeLaneDistanceAt(actor.curveSamples,record.previousParameter,0),travel),0);record.nextParameter=step.parameter;if(step.overflow===0)continue;record.previousParameter=1;actor.flags=(actor.flags&0xff7fffff)>>>0;travel=step.overflow;actor.curve=nativeGraphPathCurve(scene.graph,path);}
    let step=nativeLaneParameterAt(scene.pathSamples[path],add(nativeLaneDistanceAt(scene.pathSamples[path],record.previousParameter,1),travel),1);record.nextParameter=step.parameter;
    if(step.overflow<=0)continue;let next=-1,visits=0;
    while(step.overflow>0){
     if(++visits>100000)throw Error('Original private departure continuation exceeds browser bound');
     // Native deliberately re-queries the invocation's path, even when more
     // overflow remains after sampling its continuation.
     next=nativeGraphNextAuthoredPath(scene.graph,path,0);if(next===-1){merge=true;break;}
     step=nativeLaneParameterAt(scene.pathSamples[next],step.overflow,1);record.nextParameter=step.parameter;if(step.overflow===0)actor.curve=nativeGraphPathCurve(scene.graph,next);
    }
    if(!merge){if(next!==path){const source=call(providers,'sourceRowsForReference',actor.sourceReference);if(source!==null){const copy={previousParameter:f(record.nextParameter),nextParameter:-1,previousLane:f(record.nextLane),nextLane:f(record.nextLane),agentId:id};record.agentId=-1;call(providers,'enqueueUnit',source,next,1,actor,copy,-1);common.queueIdentity=next*2|1;}}continue;}
   }
  }
  let encoded=readPath(actor,0),road=encoded>>1,direction=encoded&1;
  if(road<0||road>=state.roadGraph.pathSlots.length||(state.roadGraph.pathSlots[road]&1)){
   const output={parameter:actor.field17c},result=providers.findViableRoad?call(providers,'findViableRoad',actor,common):nativeCarFindViableRoad(state,actor,common,providers,output);
   if(!providers.findViableRoad)actor.field17c=output.parameter;
   if(result===null){record.agentId=-1;call(providers,'requestRemoval',id);continue;}
   road=result.segmentIndex;actor.field17c=f(result.parameter);
   const context=call(providers,'contextForSink',common.sinkIndex,true);
   direction=providers.roadDirection?call(providers,'roadDirection',context,id,common,road,actor.field17c):nativeCarOrdinaryRoadDirection(state,common,id,road,actor.field17c,context,providers);
   if(providers.initializeRoute!==undefined)call(providers,'initializeRoute',actor,common,record,road,direction,1);else nativeInitializeCarRouteCache(state,actor,common,record,road,direction,1,providers);
  }
  if(!signed(road)||road<0||![0,1].includes(direction)||!finite(actor.field17c)||!finite(actor.field16c)||!word(actor.controlByte))throw Error('Original resolved departure road required');
  const table=samples(state,road),distance=nativeLaneDistanceAt(table,actor.field17c,direction),tail=state.identity30===0x6afe622f?50:10;
  // Preserve retained x87 arithmetic until the native Float argument store.
  const end=nativeLaneParameterAt(table,f(f(state.distance2a4)+f(actor.field16c)+distance+tail),direction).parameter;
  const lane=nativeCarSpawnDirection(curve(state,road,providers),actor.field17c,common.position,state.leftHandTraffic)===direction?style(state,road).laneCount-1:0;
  if(!(actor.controlByte&32)){
   const front=providers.roadBlocker?call(providers,'roadBlocker',id,lane,road,direction,actor.field17c,end):nativeCarFindRoadBlocker(state.primary[road].queues[direction],table,id,lane,direction,actor.field17c,end,providers);if(front!==null)continue;
   const rear=providers.crossRoadBlocker?call(providers,'crossRoadBlocker',id,road,direction,lane,distance,{value:200},true):nativeCarCrossRoadBlocker(state,id,road,direction,lane,distance,{value:200},true,providers);if(rear!==-1)continue;
  }
  record.agentId=-1;const entry=nativeLaneParameterAt(table,add(distance,tail),direction);
  const admitted=providers.admitFromUnit?call(providers,'admitFromUnit',common,id,road,direction,entry.parameter):nativeAdmitCarFromUnit(state,common,id,road,direction,entry.parameter,providers);if(typeof admitted!=='boolean')throw Error('Original road admission result required');
  if(!admitted){call(providers,'requestRemoval',id);continue;}
  if(providers.releaseReservations)call(providers,'releaseReservations',actor,common);else nativeReleaseCarRouteReservations(actor,common,providers);
  actor.laneBytes[2]=lane&255;actor.field17c=entry.parameter;actor.flags=((actor.flags&0xfdffffff)|0x20000)>>>0;
  nativeBuildCarRoadDepartureCurve(state,actor,common,road,direction,entry.parameter,entry.overflow,providers);
 }
}

// Source owners store the original five raw words, as do admission, waiting
// and road queues. Views write directly through those words; taking a logical
// snapshot here preserves the source routine's vector-end snapshot even when
// an enqueue appends another record during this pass.
export function nativeMoveCarOutboundUnitStorage(state,queue,path,providers){
 if(!Array.isArray(queue)||queue.length>100000)throw Error('Original raw outbound queue required');
 nativeMoveCarOutboundUnitQueue(state,queue.map(nativeCarQueueRecordView),path,providers);
}
