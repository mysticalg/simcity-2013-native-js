const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const mul=(a,b)=>f(f(a)*f(b)),add=(a,b)=>f(f(a)+f(b));
// Pinned current executable .rdata: d26d38=00008037,
// d2af54=0000f041, cf8cd0=77cc2b32. These are immutable original constants,
// not inferred simulation defaults or a process-specific memory layout.
const MIN_STEP=2**-16,NORMALIZE_EPSILON=f(1e-8),SPECIAL_SPEED=30;
function normalize(actor,speed){
 const x=f(actor.velocity78),y=f(actor.velocity7c),length=f(Math.sqrt(add(add(mul(x,x),mul(y,y)),NORMALIZE_EPSILON))),inverse=f(1/length);
 actor.velocity78=mul(mul(inverse,x),speed);actor.velocity7c=mul(mul(inverse,y),speed);
}
// Complete 0073d280, after the walker's real acceleration/route integrator.
// Offsets remain explicit; this function does not invent an acceleration,
// route, crowd target, elapsed time or saved actor. It preserves SSE stores.
export function nativeStepPedestrianVelocity(actor,delta,mode){
 if(!word(actor?.flags)||!['acceleration70','acceleration74','velocity78','velocity7c','maxSpeed144'].every(key=>finite(actor[key]))||!finite(delta)||!Number.isInteger(mode)||mode< -0x80000000||mode>0x7fffffff)throw Error('Original pedestrian velocity/acceleration fields, delta and motion mode required');
 delta=f(delta);if(delta<MIN_STEP)return;
 if(actor.flags&0x60000000){normalize(actor,SPECIAL_SPEED);return;}
 if(mode===3&&(actor.flags&0xff5000))return;
 actor.velocity78=add(mul(actor.acceleration70,delta),actor.velocity78);
 actor.velocity7c=add(actor.velocity7c,mul(actor.acceleration74,delta));
 const speedSquared=add(mul(actor.velocity78,actor.velocity78),mul(actor.velocity7c,actor.velocity7c));
 if(speedSquared>mul(actor.maxSpeed144,actor.maxSpeed144))normalize(actor,f(actor.maxSpeed144));
}
