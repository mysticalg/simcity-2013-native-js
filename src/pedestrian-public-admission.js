import{nativeGraphNearestCurve}from'./graph-nearest-curve.js';
import{nativeGraphPathCurve}from'./graph-construction.js';
import{nativeRoadCurveDerivative}from'./road-junction-corners.js';
import{nativePedestrianInitialPublicLane,nativePedestrianEntrySide}from'./pedestrian-road-entry.js';
import{nativeInsertPedestrianUnitQueue}from'./pedestrian-unit-attachment.js';
const f=Math.fround,signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),vector=v=>Array.isArray(v)&&v.length===3&&v.every(finite),bits=n=>{const v=new DataView(new ArrayBuffer(4));v.setFloat32(0,n,true);return v.getUint32(0,true);};
const call=(p,name,...args)=>{if(typeof p?.[name]!=='function')throw Error('Original public walker admission owner required: '+name);return p[name](...args);};
//Complete83EE40 with real native73DE00/60→742870 queue insertion and6244C0
//heading. The final7421C0 actor/path initializer is an actual required owner,
//not a fabricated road success or a substitution of Vehicle actor controls.
export function nativeAdmitPedestrianToRoad(state,common,id,spawn,p){
 if(!signed(id)||id<0||typeof spawn!=='boolean'||!signed(common?.sinkIndex)||!vector(common.position)||!vector(common.direction)||!Array.isArray(state?.primary)||!Array.isArray(state.roadStyles)||!state.roadGraph||!word(state.identity30)||![state.radiusCC,state.radiusD0].every(finite)||typeof state.leftHandTraffic!=='boolean')throw Error('Original walker public admission state, graph, styles and common record required');
 const context=call(p,'contextForSink',common.sinkIndex,true);if(context===null)return false;
 const radius=state.identity30===0?state.radiusCC:state.radiusD0,mask=state.identity30===0?Array(8).fill(0):context.allowedKinds;
 const hit=p?.nearestCurve?p.nearestCurve(common.position,radius,mask):nativeGraphNearestCurve(state.roadGraph,common.position,radius,mask,{indexFlag:1});if(hit===null)return false;
 if(!signed(hit?.segmentIndex)||hit.segmentIndex<0||!finite(hit.parameter))throw Error('Original public pedestrian nearest-curve result required');const path=hit.segmentIndex,row=state.primary[path];if(!signed(row?.styleIndex))throw Error('Original public pedestrian path profile required');if(row.styleIndex<0||row.styleIndex>=state.roadStyles.length)return false;
 const curve=()=>p?.pathCurve?p.pathCurve(path):nativeGraphPathCurve(state.roadGraph,path),parameter=f(hit.parameter),direction=spawn?nativePedestrianEntrySide(common,curve(),parameter,state.leftHandTraffic):call(p,'chooseDirection',context,id,path,parameter);
 if(![0,1].includes(direction)||!Array.isArray(row.queues)||row.queues.length!==2||!Array.isArray(row.queues[direction]))throw Error('Original public pedestrian direction and owned queue required');
 const lane=f(nativePedestrianInitialPublicLane(state.roadStyles[row.styleIndex],id,state.laneRandom,p)),raw=[bits(parameter),bits(parameter),bits(lane),bits(lane),id],index=nativeInsertPedestrianUnitQueue(row.queues[direction],raw,direction),heading=nativeRoadCurveDerivative(curve(),parameter);
 for(let axis=0;axis<3;axis++)common.direction[axis]=direction===1?f(-heading[axis]):heading[axis];common.queueIdentity=path*2|direction;call(p,'initializePublic',id,index);return true;
}
