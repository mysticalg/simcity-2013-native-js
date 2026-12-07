import {nativeVehicleCurvePoseSample} from './vehicle-pose-commit.js';
import {nativeCarQueueRecordView} from './car-queue-record.js';
const f=Math.fround,add=(a,b)=>f(a+b),mul=(a,b)=>f(a*b),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,vector=v=>Array.isArray(v)&&v.length===3&&v.every(finite);
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original private pose consumer required: '+key);return p[key](...args);};
// Complete 00720480 on non-drone handlers. Unlike initial attachment721860,
// this commits an existing queue cursor, resolves its own scene/style and
// preserves nextParameter=-1 as a pending marker. A missing unit/spawn flag2
// does not commit either the common pose or previous queue fields.
export function nativeCommitCarUnitPose(state,actor,record,unit,path,direction,p){
 if(unit===null)return;
 if(!word(actor?.flags))throw Error('Original private pose actor flags required');if(actor.flags&2)return;
 if(!word(state?.identity30)||state.identity30===0xcad37bd0||typeof state.leftHandTraffic!=='boolean'||!Number.isInteger(path)||path<0||![0,1].includes(direction)||!finite(record?.previousParameter)||!finite(record.nextParameter)||!finite(record.nextLane)||!Number.isInteger(record.agentId)||record.agentId<0)throw Error('Original non-drone private pose state required');
 const parameter=f(record.nextParameter)===-1?f(record.previousParameter):f(record.nextParameter),sample=nativeVehicleCurvePoseSample(actor.curve,parameter);
 let position=sample.position,heading=sample.direction;
 if(!(actor.flags&0x800000)){
  const scene=call(p,'resolveUnitSceneForUnit',unit,actor.sourceDefinition48,actor.sourceInstance54);
  if(scene!==null){
   const binding=scene?.graph?.pathBindings?.[scene.graph.paths?.[path]?.nodeRecord],style=state.roadStyles?.[binding?.connectionType];
   if(!Number.isInteger(style?.laneCount))throw Error('Original private pose connection style required');
   if(style.laneCount!==0){
    if(!finite(style.width)||!finite(style.offset))throw Error('Original private pose lane offset required');
    const perpendicular=[heading[1],f(-heading[0]),0],inverse=f(1/f(Math.sqrt(add(add(add(mul(perpendicular[0],perpendicular[0]),mul(perpendicular[1],perpendicular[1])),mul(perpendicular[2],perpendicular[2])),f(1e-8)))));
    const offset=mul(mul(add(mul(style.width,record.nextLane),style.offset),state.leftHandTraffic?-1:1),direction===0?1:-1);
    position=position.map((n,axis)=>add(mul(mul(perpendicular[axis],inverse),offset),n));
   }
   const frame=unit.frame;if(!word(frame?.flags)||!finite(frame.scale)||!vector(frame.position)||!Array.isArray(frame.axes)||frame.axes.length!==9||!frame.axes.every(finite))throw Error('Original private pose unit frame required');
   if(frame.flags&2){
    const m=frame.axes.map(f),[x,y,z]=position;position=[add(add(mul(m[3],y),mul(m[6],z)),mul(m[0],x)),add(add(mul(m[1],x),mul(m[4],y)),mul(m[7],z)),add(add(mul(m[2],x),mul(m[5],y)),mul(m[8],z))];
    const [dx,dy,dz]=heading;heading=[0,1,2].map(axis=>add(add(mul(m[6+axis],dz),mul(m[3+axis],dy)),mul(m[axis],dx)));
   }
   position=position.map((n,axis)=>add(frame.position[axis],mul(n,frame.scale)));
  }
 }
 if(!(actor.flags&0x800000)&&direction===1)heading=heading.map(n=>mul(n,-1));
 const common=call(p,'getCommon',record.agentId);if(!vector(common?.position)||!vector(common.direction))throw Error('Original committed private common pose required');
 for(let axis=0;axis<3;axis++){common.position[axis]=position[axis];common.direction[axis]=heading[axis];}
 record.previousLane=f(record.nextLane);record.previousParameter=parameter;
}
// Complete 007290f0. Native vector end is snapshotted before actor/scene
// consumers; no queue compaction or additional movement belongs to this pass.
export function nativeCommitCarUnitQueue(state,records,path,direction,p){
 if(!Array.isArray(records)||records.length>100000)throw Error('Original private pose queue required');
 const count=records.length;
 for(let i=0;i<count;i++){const record=records[i];if(!Number.isInteger(record?.agentId))throw Error('Original private pose identity required');if(record.agentId<0)continue;const actor=call(p,'getActor',record.agentId),unit=call(p,'unitForReference',actor.sourceReference);nativeCommitCarUnitPose(state,actor,record,unit,path,direction,p);}
}
export function nativeCommitCarUnitStorage(state,queue,path,direction,p){if(!Array.isArray(queue))throw Error('Original private pose storage required');return nativeCommitCarUnitQueue(state,queue.map(nativeCarQueueRecordView),path,direction,p);}
