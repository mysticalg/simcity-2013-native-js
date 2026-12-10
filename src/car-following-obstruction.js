import {nativeLaneDistanceAt,nativeLaneParameterAt} from './lane-distance.js';
const f=Math.fround,MAX=f(3.4028234663852886e38),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
// Complete0071F170. The leading actor's +170 rear extent is added to its
// real lane distance before the strict horizon test. Entry and temporary
// curve states use the actual actor's ten samples, without a clear-road
// shortcut or a synthetic gap based only on the two displayed positions.
export function nativeCarFollowingObstruction(state,record,actor,ahead,aheadId,parameter,path,direction,output){
 if(!Number.isInteger(actor?.flags)||actor.flags<0||actor.flags>0xffffffff||!['field164','stopDistance174','field16c'].every(key=>finite(actor[key]))||!finite(state?.distance2a4)||!finite(ahead?.field170)||!signed(aheadId)||!finite(parameter)||!signed(path)||path<0||![0,1].includes(direction)||!signed(output?.value))throw Error('Original following-car state and output owner required');
 let horizon=f(actor.field164);const extended=f(f(f(actor.stopDistance174)+f(state.distance2a4))+f(actor.field16c));if((actor.flags&4)&&extended>horizon)horizon=extended;
 let start,end;
 const curve=!!(actor.flags&0x400);
 if(curve){
  if(!finite(actor.field178))throw Error('Original following-car curve cursor required');start=f(actor.field178);
  end=nativeLaneParameterAt(actor.curveSamples,f(nativeLaneDistanceAt(actor.curveSamples,start,0)+horizon),0).parameter;
 }else if(actor.flags&0x20000){
  if(!finite(actor.field178)||!finite(actor.field17c))throw Error('Original following-car entry cursor required');
  const entry=nativeLaneParameterAt(actor.curveSamples,f(nativeLaneDistanceAt(actor.curveSamples,actor.field178,0)+horizon),0);start=f(actor.field17c);
  if(entry.overflow<=0)end=start;
  else{
   const encoded=actor.rows?.[1]?.[0];if(!Number.isInteger(encoded)||encoded<0||encoded>32767)throw Error('Original following-car entry path required');
   path=encoded>>1;direction=encoded&1;end=nativeLaneParameterAt(state.primary?.[path]?.samples,f(nativeLaneDistanceAt(state.primary?.[path]?.samples,start,direction)+entry.overflow),direction).parameter;
  }
 }else{
  if(!finite(record?.previousParameter))throw Error('Original following-car road parameter required');start=f(record.previousParameter);
  end=nativeLaneParameterAt(state.primary?.[path]?.samples,f(nativeLaneDistanceAt(state.primary?.[path]?.samples,start,direction)+horizon),direction).parameter;
 }
 const samples=curve?actor.curveSamples:state.primary?.[path]?.samples,side=curve?0:direction;
 const extent=Math.max(0,f(f(ahead.field170)+nativeLaneDistanceAt(samples,parameter,side))),at=nativeLaneParameterAt(samples,extent,side).parameter;
 let distance=f(-f(f(state.distance2a4)+f(actor.field16c)));
 if(side===0?at<end:end<at){distance=f((nativeLaneDistanceAt(samples,at,side)-nativeLaneDistanceAt(samples,start,side))+distance);output.value=aheadId;}
 return output.value===-1?MAX:distance;
}
