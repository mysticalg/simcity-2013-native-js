const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const fields=['0f1cc800','0f1cc801','0f3aef6a','0f32361c','0f1cc802','0f1cc803'];
const array=value=>Array.isArray(value)&&value.length<=100000&&value.every(finite);
function validate(state){
 if(!state||!finite(state.baseHeight)||typeof state.baseHeightReady!=='boolean'||!array(state.scales)||state.scales.length!==3||!Array.isArray(state.curves)||state.curves.length!==6||!state.curves.every(array))throw Error('Original vehicle height-scale state required');
}
// 00819400: ordinary/impostor/mesh scalars start at1; base-height lookup has
// not been latched, and all6 source vectors start empty.
export function nativeVehicleHeightScaleState(){return {baseHeight:0,baseHeightReady:false,scales:[1,1,1],curves:fields.map(()=>[])};}

// Complete scalar/vector contents of00819530. The Float-array property
// interface is supplied; native heap allocation is replaced by owned arrays.
// Every old vector is cleared even if the corresponding property is missing.
// Loading resets the base-height latch but does not change current scalars.
export function nativeVehicleLoadHeightScale(state,getFloatArray){
 validate(state);if(typeof getFloatArray!=='function')throw Error('Original Float-array property interface required');
 for(let i=0;i<fields.length;i++){
  state.curves[i].length=0;const values=getFloatArray(parseInt(fields[i],16));
  if(values===null)continue;
  if(!array(values))throw Error('Original height-scale Float array required');
  state.curves[i]=values.map(f);
 }
 state.baseHeight=0;state.baseHeightReady=false;
 return state;
}

// Complete00819270 latch over the original readiness/value interfaces. Once
// ready, source does not query either interface again until properties reload.
export function nativeVehicleLatchHeightScaleBase(state,core){
 validate(state);
 if(state.baseHeightReady)return false;
 if(typeof core?.isReady!=='function'||typeof core?.getValue!=='function')throw Error('Original core readiness and Float-value interfaces required');
 const ready=core.isReady();if(typeof ready!=='boolean')throw Error('Original core readiness Boolean required');
 if(!ready)return false;
 const height=core.getValue(0x00fee618);if(!finite(height))throw Error('Original base-height Float required');
 state.baseHeight=f(height);state.baseHeightReady=true;return true;
}

// 00819200, with x87 division/addition until its caller's Floatstore. The
// source searches actual input order, rather than sorting/deduplicating it.
function locate(values,query){
 const count=values.length;
 if(count<=1||values[0]>=query)return 0;
 if(query>=values[count-1])return 1;
 for(let next=1;next<count;next++)if(values[next]>query)return f(((next-1)+(query-values[next-1])/(values[next]-values[next-1]))/(count-1));
 return 0;
}
// 008191a0. Position arithmetic is SSE Float32; interpolation itself remains
// x87 until the scalar Floatstore. No interpolated partial result is rounded.
function sample(values,parameter){
 if(values.length===1)return values[0];
 const position=f(f(values.length-1)*parameter),index=Math.trunc(position),fraction=f(position-f(index));
 return fraction>0?f(values[index]+(values[index+1]-values[index])*fraction):values[index];
}

// Complete008192e0. cameraHeight is the original cameraZ; multiplier is the
// actual named module Float00e098ec, never a guessed enlargement. Real input
// arrays allow ordinary impostor, alternate impostor and mesh outputs to be
// different, and independently missing inputs retain source scalar1.
export function nativeVehicleUpdateHeightScale(state,cameraHeight,multiplier){
 validate(state);if(!finite(cameraHeight)||!finite(multiplier))throw Error('Original camera-height and module scale Float required');
 const query=f(f(multiplier)*f(f(cameraHeight)-f(state.baseHeight)));
 state.scales=[1,1,1];
 for(let i=0;i<3;i++)if(state.curves[i*2].length&&state.curves[i*2+1].length)state.scales[i]=sample(state.curves[i*2+1],locate(state.curves[i*2],query));
 return state.scales;
}
