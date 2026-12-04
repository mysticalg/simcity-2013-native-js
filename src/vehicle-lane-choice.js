// Complete 00720a60 with the caller's resolved cached-path metadata.
// Transition values and flag bit 3 retain raw identities; maneuver names and
// path-flag semantics are not inferred from their effect on lane numbering.
const f=Math.fround,integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const clamp=lane=>Math.max(0,Math.min(3,lane));
function count(profile){if(!integer(profile?.laneCount,0,0x7fffffff))throw Error('Missing original lane-count profile');return profile.laneCount;}
function flags(profile){if(!integer(profile?.flags,0,255))throw Error('Missing original path flags');return profile.flags;}
export function nativeVehicleLaneChoice(input){
 if(!input||!integer(input.lane,-128,127)||!integer(input.routeIndex,0,0x7ffffffe))throw Error('Invalid original cached lane-choice state');
 let lane=input.lane;
 if(input.routeIndex>=11)return clamp(lane);
 if(!integer(input.transition,0,255))throw Error('Missing original route transition byte');
 if(input.transition===1){
  const current=count(input.current),currentFlags=flags(input.current),next=count(input.next);
  if(next<current){
   if((currentFlags&8)&&(flags(input.next)&8))lane=Math.trunc(f(f(f(next)/f(current))*f(lane)));
   else if(lane>next-1)lane=next-1;
  }else if(current<next)lane++;
  else if(lane>next-1)lane=next-1;
 }else if(input.transition===2){const last=count(input.next)-1;if(lane>last)lane=last;}
 else if(input.transition===3){const current=count(input.current),next=count(input.next);if(next<current&&lane<current-next)return 0;lane=(lane-current+next)|0;}
 return clamp(lane);
}
