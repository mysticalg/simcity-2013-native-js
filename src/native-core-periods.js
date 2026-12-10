const f=Math.fround,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const bits=new DataView(new ArrayBuffer(4));
function raw(n){bits.setFloat32(0,n,true);return bits.getUint32(0,true);}
function scalar(n){bits.setUint32(0,n,true);return bits.getFloat32(0,true);}
function dyadic(n){const value=raw(n),exponent=(value>>>23)&255,mantissa=BigInt((value&0x7fffff)+(exponent?0x800000:0));return{m:value>>>31?-mantissa:mantissa,e:exponent?exponent-150:-149};}
function plus(a,b){const e=Math.min(a.e,b.e);return{m:(a.m<<BigInt(a.e-e))+(b.m<<BigInt(b.e-e)),e};}
function rounded(value,precision,minExponent=-20000){
 let {m,e}=value;const negative=m<0n;if(negative)m=-m;
 const shift=Math.max(0,m.toString(2).length-precision,minExponent-e);
 if(shift){const s=BigInt(shift),q=m>>s,remainder=m-(q<<s),half=1n<<(s-1n);m=q+(remainder>half||remainder===half&&(q&1n)?1n:0n);e+=shift;}
 return{m:negative?-m:m,e};
}
function float(value){const v=rounded(value,24,-149);return f(Number(v.m)*2**v.e);}
function absolute(tick,factor,phase){
 //An unsigned32*Float24 product fits x87's64-bit significand. Adding the
 //phase rounds at64bits; converting through a host double first loses the
 //fraction before the native subtraction at large city ticks.
 const product=dyadic(factor);product.m*=BigInt(tick);
 const value=rounded(plus(product,dyadic(phase)),64),cycle=floor(float(value)),other=dyadic(cycle);other.m=-other.m;
 const fraction=float(rounded(plus(value,other),64));return{cycle,fraction};
}
//The native SSE rounding correction, including signed zero and large values.
function floor(value){const magic=scalar(0x4b000000|(raw(value)&0x80000000)),rounded=f(f(value+magic)-magic);return f(rounded-(scalar(raw(value)&0x80000000)<f(rounded-value)?1:0));}
export const nativeCorePeriodFloorFloat=floor;
function validate(state,phases){
 const count=state?.fractions?.length;
 if(!Number.isInteger(count)||count>65536||!Array.isArray(state.fractions)||!Array.isArray(state.cycles)||!Array.isArray(state.factors)||state.cycles.length!==count||state.factors.length!==count||![state.fractions,state.cycles,state.factors].every(a=>a.every(finite))||(phases&&(!Array.isArray(state.phases)||state.phases.length!==count||!state.phases.every(finite))))throw Error('Original parallel core period storage required');
 return count;
}
//Original005E938F..005E95CF registration-table fill after vector allocation.
//Keys retain the source order; a null phase table is an explicit source case.
export function nativeConstructCorePeriods({keys,seconds,phases,tickRate}){
 if(!Array.isArray(keys)||keys.length>65536||!keys.every(word)||!Array.isArray(seconds)||seconds.length!==keys.length||!seconds.every(finite)||!finite(tickRate)||(phases!==null&&(!Array.isArray(phases)||phases.length!==keys.length||!phases.every(finite))))throw Error('Original configured core period tables required');
 const storedPhases=phases===null?keys.map(()=>0):phases.map(f),factors=seconds.map(value=>f(value)>0?f(1/f(f(tickRate)*f(value))):0);
 if(!factors.every(finite))throw Error('Native core period factor exceeds finite Float range');
 return{keys:[...keys],factors,phases:storedPhases,fractions:[...storedPhases],cycles:keys.map(()=>0)};
}
export function nativeCorePeriodsFromClock(clock){
 if(clock?.format!==1||!Array.isArray(clock.periods)||clock.periods.some(row=>typeof row.id!=='string'||!/^[0-9a-f]{8}$/i.test(row.id)||!finite(row.phase)))throw Error('Recovered original clock catalogue required');
 return nativeConstructCorePeriods({keys:clock.periods.map(row=>parseInt(row.id,16)),seconds:clock.periods.map(row=>row.seconds),phases:clock.periods.map(row=>row.phase),tickRate:clock.tickRate});
}
//Whole005D0110: absolute native tick to per-period fraction and cycle.
//factors/phases are actual registered values; this API invents no period.
export function nativeSetCorePeriods(state,tick){
 const count=validate(state,true);if(!word(tick))throw Error('Original unsigned core tick required');
 for(let i=0;i<count;i++){
  //FILD/FADD/FMUL/FADD stay in x87 through the final fractional subtraction.
  //The floor calculation alone receives a Float32 copy of that value.
  const {cycle,fraction}=absolute(tick,f(state.factors[i]),f(state.phases[i]));state.cycles[i]=cycle;state.fractions[i]=fraction;
 }
 return state;
}
//Whole005D01D0: fractional frame advance after the integer phases.
export function nativeAdvanceCorePeriods(state,delta){
 const count=validate(state,false);if(!finite(delta))throw Error('Original Float frame delta required');delta=f(delta);
 for(let i=0;i<count;i++){
  const value=f(f(f(state.factors[i])*delta)+f(state.fractions[i])),cycle=floor(value);state.fractions[i]=f(value-cycle);state.cycles[i]=f(cycle+f(state.cycles[i]));
 }
 return state;
}
