import {pedestrianIdleSpeedSquaredThreshold} from './vehicle-render-runtime.js';
const f=Math.fround,finite=value=>Number.isFinite(value)&&Number.isFinite(f(value));
const byte=value=>Number.isInteger(value)&&value>=0&&value<=255;

// Complete0077f050: the caller owns the actual stable random bits, velocity,
// native scale and runtime idle predicate. No decorative actor is allocated.
export function nativeSelectPedestrianAppearance(appearance,frame,{idleSpeedSquaredThreshold=pedestrianIdleSpeedSquaredThreshold}={}){
 if(!Array.isArray(appearance?.rows)||appearance.rows.length>4096||!Number.isInteger(appearance.numOptions)||appearance.numOptions<0||appearance.numOptions>0xffffffff||!finite(idleSpeedSquaredThreshold)||!Array.isArray(frame?.velocity)||frame.velocity.length!==3||!frame.velocity.every(finite)||!Number.isInteger(frame.randomBits)||frame.randomBits<0||frame.randomBits>0xffffffff||!finite(frame.scale))throw Error('Original pedestrian appearance, native frame and idle threshold required');
 let options=0;
 for(const row of appearance.rows){
  if(!['head','headCount','body','bodyCount','outfit','outfitCount'].every(key=>byte(row[key]))||!finite(row.minScale)||!finite(row.maxScale))throw Error('Original pedestrian option table required');
  options+=row.headCount*row.bodyCount*row.outfitCount;
 }
 if(options!==appearance.numOptions)throw Error('Original pedestrian option count does not match its table');
 let body=0,head=0,outfit=0,minScale=1,maxScale=1;
 if(appearance.numOptions){
  let index=(frame.randomBits>>>12)%appearance.numOptions,row;
  if(appearance.numOptions<=appearance.rows.length)row=appearance.rows[index];
  else for(const candidate of appearance.rows){const count=candidate.headCount*candidate.bodyCount*candidate.outfitCount;if(index<count){row=candidate;break;}index-=count;}
  if(row){
   minScale=f(row.minScale);maxScale=f(row.maxScale);
   const ranged=appearance.numOptions>appearance.rows.length;
   const selectedBody=ranged?(row.body+index%row.bodyCount)&255:row.body;
   const remaining=ranged?Math.floor(index/row.bodyCount):0;
   const selectedHead=ranged?(row.head+remaining%row.headCount)&255:row.head;
   const selectedOutfit=ranged?(row.outfit+Math.floor(remaining/row.headCount))&255:row.outfit;
   // Preserve the original guards, including its body==3/head-bit collision.
   if(selectedBody<=3&&selectedHead<=50){body=selectedBody;head=selectedHead;outfit=selectedOutfit;}
  }
 }
 const [vx,vy,vz]=frame.velocity.map(f),speedSquared=f(f(f(vz*vz)+f(vy*vy))+f(vx*vx));
 const moving=speedSquared>f(idleSpeedSquaredThreshold)?1:0;
 const modelFlag=(1n<<BigInt(body*3+moving))|(1n<<BigInt(head+9));
 const jitter=(frame.randomBits>>>8)&15;
 const scale=f(f(f(f(f(maxScale-minScale)*jitter)*0.06666667014360428)+minScale)*f(frame.scale));
 return {modelFlag,simInfo:((((frame.randomBits&255)<<8)|outfit)<<8)>>>0,scale};
}

// Field order and inclusive range arithmetic come from00780e00's Sim branch.
// The original table has byte-sized starts/counts and Float32 scale limits.
export function nativePedestrianOptionTable(properties){
 const fields=['0cbd25c1','0cbd25c2','0cbd25c3'];
 const arrays=fields.map(key=>properties?.[key]);
 if(arrays.some(value=>!Array.isArray(value))||arrays.some(value=>value.length!==arrays[0].length)||arrays[0].length>4096)throw Error('Recovered original Sim appearance columns required');
 const rows=[];let numOptions=0;
 for(let i=0;i<arrays[0].length;i++){
  const start=fields.map(key=>properties[key][i]);
  const end=['0cbd25c4','0cbd25c5','0cbd25c6'].map((key,j)=>properties[key]?.[i]??start[j]);
  if(![...start,...end].every(value=>Number.isInteger(value)&&value>=0&&value<=0xffffffff))throw Error('Original Sim range columns required');
  const counts=start.map((value,j)=>value<=end[j]?((end[j]&255)-(value&255)+1)&255:1);
  const min=f(properties['0cbd25ca']?.[i]??properties['0cbd25cb']?.[i]??1),max=f(properties['0cbd25cb']?.[i]??properties['0cbd25ca']?.[i]??1);
  if(!finite(min)||!finite(max))throw Error('Original Sim scale columns required');
  const row={head:start[0]&255,headCount:counts[0],body:start[1]&255,bodyCount:counts[1],outfit:start[2]&255,outfitCount:counts[2],minScale:min,maxScale:max};
  rows.push(row);numOptions+=counts.reduce((a,b)=>a*b,1);
 }
 if(numOptions>0xffffffff)throw Error('Original Sim option count exceeds supported storage');
 return {rows,numOptions};
}
