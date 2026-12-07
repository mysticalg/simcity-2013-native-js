import{pedestrianActorInitialMotion}from'./pedestrian-runtime.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),mul=(a,b)=>f(f(a)*f(b)),add=(a,b)=>f(f(a)+f(b));
// Complete0073a430. The desired two-component steering vector comes from
// actual route/nearby-agent/boundary consumers, not a browser target vector.
// Original direction-dependent +34/+38 caps and flag100 reverse branch stay
// distinct; global initial motion is the capturedfe5f80/84, not inferred zero.
export function nativePedestrianSteeringAcceleration(actor,desired,initialMotion=pedestrianActorInitialMotion){
 if(!Number.isInteger(actor?.flags)||actor.flags<0||actor.flags>0xffffffff||!['attribute34','attribute38','velocity78','velocity7c','field140'].every(key=>finite(actor[key]))||f(actor.field140)<=0||!Array.isArray(desired)||desired.length!==2||!desired.every(finite)||!Array.isArray(initialMotion)||initialMotion.length!==2||!initialMotion.every(finite))throw Error('Original pedestrian steering, motion, attributes and positive response time required');
 const x=f(desired[0]),y=f(desired[1]),length=f(Math.sqrt(add(mul(x,x),mul(y,y))));if(length<=2**-16)return initialMotion.map(f);
 const inverse=f(1/length),direction=[mul(x,inverse),mul(y,inverse)],speed=f(Math.sqrt(add(mul(actor.velocity78,actor.velocity78),mul(actor.velocity7c,actor.velocity7c))));
 const dot=add(mul(actor.velocity7c,direction[1]),mul(actor.velocity78,direction[0]));let magnitude=f(length/f(actor.field140)),cap;
 if(dot>mul(speed,.5))cap=f(actor.attribute34);
 else if(mul(speed,-.5)>dot){if(actor.flags&0x100)cap=f(actor.attribute38);}
 else cap=f(Math.min(actor.attribute34,actor.attribute38));
 if(cap!==undefined&&magnitude>cap)magnitude=cap;
 return direction.map(n=>mul(n,magnitude));
}
