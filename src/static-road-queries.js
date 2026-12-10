import {nativeGraphNearestCurve} from './graph-nearest-curve.js';

const finite=n=>Number.isFinite(n)&&Number.isFinite(Math.fround(n));
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const numberKey=n=>Object.is(n,-0)?'-0':String(n);
// Browser optimization around the unchanged original query. Each road runtime
// owns one graph; road edits replace that runtime. Repeated sink registrations
// at the same point can share only the pure geometric result, never capacities,
// reservations, costs or random state. No scratch/trace caller uses this cache.
export class NativeStaticRoadQueries{
 constructor(graph,limit=4096){
  if(!graph||!Number.isInteger(limit)||limit<1||limit>65536)throw Error('Static road graph and bounded query cache required');
  this.graph=graph;this.limit=limit;this.revision=graph.changeCount;this.entries=new Map();this.hits=0;this.misses=0;
 }
 nearestCurve(position,radius,mask){
  if(!Array.isArray(position)||position.length!==3||!position.every(finite)||!finite(radius)||radius<0||!Array.isArray(mask)||mask.length!==8||!mask.every(word))throw Error('Original graph curve-query state required');
  if(this.revision!==this.graph.changeCount){this.entries.clear();this.revision=this.graph.changeCount;}
  const key=[...position,radius,...mask].map(numberKey).join(',');
  if(this.entries.has(key)){this.hits++;const hit=this.entries.get(key);return hit===null?null:{...hit};}
  const hit=nativeGraphNearestCurve(this.graph,position,radius,mask,{indexFlag:1});this.misses++;
  if(this.entries.size===this.limit)this.entries.delete(this.entries.keys().next().value);
  this.entries.set(key,hit===null?null:{...hit});return hit;
 }
}
