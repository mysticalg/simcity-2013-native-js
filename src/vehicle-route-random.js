const uint32=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const f=Math.fround;
function check(state){if(!state||!uint32(state.word))throw Error('Invalid original route random state');}
// 00929010, after explicit initialization. The native zero-state RDTSC seed
// is a separate boundary; browser wall-clock values are not substituted here.
export function nativeVehicleRouteRandomFraction(state){
 check(state);if(state.word===0)throw Error('Original route random state requires explicit initialization');
 state.word=Math.imul(state.word,0x278dde6d)>>>0;
 const value=f(f(f(state.word|0)*2**-32)+.5);
 return value>=1?0:value;
}
// Complete 00928fe0. Preserve the full multiply/add before the 16-bit shift;
// shifting only the stored low word changes the original bounded choices.
export function nativeVehicleRouteRandomInteger(state,range){
 check(state);if(!uint32(range))throw Error('Invalid original route random range');
 const product=BigInt(state.word)*0x41c64e6dn+0x3039n;
 state.word=Number(product&0xffffffffn);
 const shifted=product>>16n&0xffffffffn;
 return Number(shifted*BigInt(range)>>32n);
}
