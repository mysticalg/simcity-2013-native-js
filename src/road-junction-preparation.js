import {collectNativeJunctionArms,layoutNativeJunctionArms} from './road-junction-arms.js';
import {nativeTransportSegmentCurve} from './zoning-road-collection.js';
// Geometry preparation in 00803b97..0080435d, plus continuation 0060b2c0
// and chord-deviation helper 006265b0. World/resource/node lifetime is external.
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),div=(a,b)=>f(a/b);
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),integer=n=>Number.isInteger(n)&&n>=0&&n<=0x7fffffff;
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(finite);
function segment(s,index){const row=s?.segments instanceof Map&&integer(index)?s.segments.get(index):null;if(!row)throw Error('Missing native junction transport segment');return row;}
export function nativeJunctionTransportContinuation(s,index,endpoint){
  if(endpoint!==0&&endpoint!==1)throw Error('Invalid native continuation endpoint');
  const row=segment(s,index),entries=row.endpointConnections?.[endpoint]??(endpoint===1?row.connections:undefined);
  if(!signed(row.pathIndex)||!Array.isArray(entries)||entries.some(n=>!integer(n)))throw Error('Missing native endpoint connection result');
  if(entries.length!==1)return -1;
  const next=entries[0]>>1,other=segment(s,next);if(!signed(other.pathIndex))throw Error('Invalid native continuation road part');
  return other.pathIndex===row.pathIndex?next:-1;
}
export function nativeRoadCurveChordDeviation(controls){
  if(!Array.isArray(controls)||controls.length!==4||!controls.every(vec))throw Error('Invalid native chord-deviation curve');
  controls=controls.map(p=>p.map(f));const delta=controls[3].map((n,i)=>sub(n,controls[0][i])),sq=delta.map(n=>mul(n,n)),inverse=div(1,add(add(sq[2],sq[1]),sq[0]));
  const residual=control=>{const v=control.map((n,i)=>sub(n,controls[0][i])),dot=add(add(mul(delta[2],v[2]),mul(delta[1],v[1])),mul(delta[0],v[0])),t=mul(dot,inverse);return v.map((n,i)=>sub(n,mul(delta[i],t)));};
  const a=residual(controls[1]),b=residual(controls[2]);
  // The two norms and their sum remain x87 until the caller compares with 10.
  // Portable double arithmetic retains the established x87 precision limit.
  const norm=v=>Math.sqrt(v[2]*v[2]+v[1]*v[1]+v[0]*v[0]);return norm(a)+norm(b);
}
function sourceFloor(q){const magic=q<0?-8388608:8388608,n=sub(add(q,magic),magic);return sub(n,sub(n,q)>0?1:0);}
function wrap(n,period){return sub(n,mul(sourceFloor(mul(n,div(1,period))),period));}
export function prepareNativeJunctionSlots(s,connections,{center,angles,layout,nodeAnglePeriod,emptyCurveRow}={}){
  const n=connections?.length;
  if(!Array.isArray(connections)||n>4||connections.some(n=>!integer(n))||!vec(center)||!Array.isArray(angles)||angles.length!==n||!angles.every(finite)||layout?.slotCount!==4||!Array.isArray(layout.order)||layout.order.length!==n||new Set(layout.order).size!==n||layout.order.some(i=>!integer(i)||i>=n)||!Array.isArray(layout.slots)||layout.slots.length!==n||new Set(layout.slots).size!==n||layout.slots.some(i=>!integer(i)||i>=4)||!finite(nodeAnglePeriod)||f(nodeAnglePeriod)<=0||!Array.isArray(emptyCurveRow)||emptyCurveRow.length!==4||!emptyCurveRow.every(finite))throw Error('Invalid native junction preparation inputs');
  center=center.map(f);angles=angles.map(f);nodeAnglePeriod=f(nodeAnglePeriod);emptyCurveRow=emptyCurveRow.map(f);
  const slotAngles=Array(4).fill(-1),chains=Array.from({length:4},()=>Array.from({length:4},()=>Array.from({length:4},()=>[0,0,0]))),reversed=Array(4).fill(false),segmentIndices=Array.from({length:4},()=>[]),connectionQueries=[];
  for(let i=0;i<n;i++)slotAngles[layout.slots[i]]=angles[layout.order[i]];
  for(let i=0;i<n;i++){
    const encoded=connections[layout.order[i]],slot=layout.slots[i],endpoint=encoded&1;let current=encoded>>1;
    for(let piece=0;piece<4&&current!==-1;piece++){
      const controls=nativeTransportSegmentCurve(s,current);chains[slot][piece]=endpoint===1?controls.reverse():controls;segmentIndices[slot].push(current);
      // Both source branches store a per-slot flag. In the reversed branch
      // the stack argument is still pushed when it reloads the slot local.
      reversed[slot]=endpoint===1;
      connectionQueries.push({index:current,flags:[endpoint^1,1,1]});current=nativeJunctionTransportContinuation(s,current,endpoint^1);
    }
  }
  for(let i=0;i<n;i++){
    const current=layout.slots[i],previous=layout.slots[(i+n-1)%n],gap=(current-previous+4)%4;
    if(gap===2&&[2,3,4].every(k=>slotAngles[(previous+k)%4]!==-1)&&nativeRoadCurveChordDeviation(chains[current][0])<10&&nativeRoadCurveChordDeviation(chains[previous][0])<10){
      const a=slotAngles[(previous+2)%4],b=slotAngles[(previous+3)%4],end=slotAngles[(previous+4)%4],ratio=div(wrap(sub(b,a),nodeAnglePeriod),wrap(sub(end,a),nodeAnglePeriod));
      slotAngles[(previous+1)%4]=wrap(add(mul(sub(1,ratio),wrap(sub(a,slotAngles[previous]),nodeAnglePeriod)),slotAngles[previous]),nodeAnglePeriod);
    }else for(let k=1;k<gap;k++){
      const delta=wrap(sub(slotAngles[current],slotAngles[previous]),nodeAnglePeriod),angle=add(div(mul(delta,k),gap),slotAngles[previous]);slotAngles[(previous+k)%4]=wrap(angle,nodeAnglePeriod);
    }
  }
  for(let slot=0;slot<4;slot++){
    const first=chains[slot][0];
    if(!first.every((p,i)=>p.every(n=>n===emptyCurveRow[i])))continue;
    const angle=slotAngles[slot],dx=mul(f(Math.sin(angle)),-150),dy=mul(f(Math.cos(angle)),150);
    chains[slot][0]=[0,f(1/3),f(2/3),1].map((t,i)=>[i===0?center[0]:add(i===3?dx:mul(dx,t),center[0]),i===0?center[1]:add(i===3?dy:mul(dy,t),center[1]),center[2]]);
  }
  if(!slotAngles.every(finite)||chains.some(c=>c.some(curve=>curve.some(p=>!p.every(finite)))))throw Error('Nonfinite native junction preparation');
  return {angles:slotAngles,chains,reversed,segmentIndices,connectionQueries};
}
export function prepareNativeJunctionGeometry(s,connections,{center,nodeAnglePeriod,emptyCurveRow,...angleOptions}={}){
  const arms=collectNativeJunctionArms(s,connections,angleOptions),layout=layoutNativeJunctionArms(arms.map(a=>a.angle),angleOptions.angleConstants);
  return {arms,layout,...prepareNativeJunctionSlots(s,connections,{center,angles:arms.map(a=>a.angle),layout,nodeAnglePeriod,emptyCurveRow})};
}
