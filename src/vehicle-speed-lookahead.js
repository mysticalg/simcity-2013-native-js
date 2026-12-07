import {nativeLaneDistanceAt,nativeLaneParameterAt} from './lane-distance.js';
import {nativeVehicleCachedPathAt} from './vehicle-cache-query.js';
const f=Math.fround,MAX=f(3.4028234663852886e38),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original speed-lookahead consumer required: '+key);return p[key](...args);};

// Complete 006cc690 with actual 0082cf80 unsigned lower_bound. The native
// comparator byte is unused. Preserve source interval order and first equal
// minimum; no interval merge, key sorting or speed default is fabricated.
export function nativeVehiclePathSpeedLimit(state,path,direction,start,end,output){
 if(!signed(path)||path<0||![0,1].includes(direction)||![start,end].every(finite)||!output||typeof output!=='object')throw Error('Original path speed interval query required');
 const ranges=state?.primary?.[path]?.speedRanges,limits=state?.speedLimits;
 if(!Array.isArray(ranges)||ranges.length>100000)throw Error('Original path speed ranges required');
 output.speed=MAX;start=f(start);end=f(end);let validated=false;
 for(const row of ranges){
  if(!word(row?.key)||!finite(row.start)||!finite(row.end))throw Error('Original path speed interval record required');const a=f(row.start),b=f(row.end);
  const intersects=direction===0?(start<=a&&b<=end)||(a<=end&&end<=b)||(a<=start&&start<=b):(b<=start&&end<=a)||(end<=b&&a<=end)||(start<=b&&a<=start);
  if(!intersects)continue;
  if(!validated){if(!Array.isArray(limits)||limits.length>100000)throw Error('Original speed-limit registry required');for(let i=0;i<limits.length;i++)if(!word(limits[i]?.key)||!finite(limits[i].value)||(i&&limits[i-1].key>limits[i].key))throw Error('Original sorted speed-limit registry required');validated=true;}
  let first=0,count=limits.length;
  while(count>0){const step=count>>1,index=first+step;if(limits[index].key<row.key){first=index+1;count-=step+1;}else count=step;}
  const value=first<limits.length&&limits[first].key===row.key?f(limits[first].value):MAX;
  if(value<output.speed&&value>=0){output.speed=value;output.parameter=direction===0?Math.max(start,a):Math.min(start,b);}
 }
}

function samples(state,path){const road=state?.primary?.[path];if(!road||!Object.hasOwn(road,'samples'))throw Error('Original speed-lookahead path table required');return road.samples;}
// Complete 0071f530, using unchanged lane-distance/parameter kernels and the
// actual per-path limit query above. A terminal route and the end of the
// lookahead horizon have distinct distance outputs in the original.
export function nativeVehicleSpeedLookahead(state,record,actor,providers={}){
 if(!finite(actor?.field164)||!finite(state?.distance2a4)||!finite(record?.previousParameter)||!signed(record.agentId)||record.agentId<0)throw Error('Original road speed-lookahead state required');
 const current=actor.rows?.[0]?.[0];if(!Number.isInteger(current)||current<0||current>32767)throw Error('Original speed-lookahead cached path required');
 let path=current>>1,direction=current&1,start=f(record.previousParameter),remaining=f(nativeLaneDistanceAt(samples(state,path),start,direction)+f(f(actor.field164)-f(state.distance2a4))),index=1;
 const output={distance:0,speed:MAX};
 while(true){
  if(index>100000)throw Error('Original speed-lookahead exceeds browser bound');
  const step=nativeLaneParameterAt(samples(state,path),remaining,direction),limit={};remaining=step.overflow;
  if(providers.pathSpeedLimit!==undefined)call(providers,'pathSpeedLimit',path,direction,start,step.parameter,limit);else nativeVehiclePathSpeedLimit(state,path,direction,start,step.parameter,limit);
  if(!finite(limit.speed))throw Error('Original path speed-limit result required');output.speed=f(limit.speed);
  if(output.speed<MAX){if(!finite(limit.parameter))throw Error('Original speed-limit parameter required');output.distance=f((nativeLaneDistanceAt(samples(state,path),limit.parameter,direction)-nativeLaneDistanceAt(samples(state,path),start,direction))+output.distance);return output;}
  if(remaining===0){output.distance=MAX;return output;}
  output.distance=f((nativeLaneDistanceAt(samples(state,path),step.parameter,direction)-nativeLaneDistanceAt(samples(state,path),start,direction))+output.distance);
  const encoded=providers.cachedPath!==undefined?call(providers,'cachedPath',actor,record.agentId,index):nativeVehicleCachedPathAt(state,actor,record.agentId,index,providers);
  if(!signed(encoded))throw Error('Original speed-lookahead next path required');if(encoded===-1)return output;
  path=encoded>>1;direction=encoded&1;start=direction;index++;
 }
}
