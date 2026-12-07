const f=Math.fround,add=(a,b)=>f(a+b),mul=(a,b)=>f(a*b),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const half=n=>Number.isInteger(n)&&n>=0&&n<=65535,vector=v=>Array.isArray(v)&&v.length===3&&v.every(finite);
function frame(value){
 if(!half(value?.flags)||!half(value.revision)||!vector(value.position)||!finite(value.scale)||!Array.isArray(value.axes)||value.axes.length!==9||!value.axes.every(finite))throw Error('Original 56-byte unit entry frame required');
 return value;
}
function copy(value){frame(value);return {flags:value.flags,revision:value.revision,position:value.position.map(f),scale:f(value.scale),axes:value.axes.map(f)};}
// Complete 004bb9d0 over finite original frames. Assignment retains the
// destination's revision and increments it only when consumed fields differ.
export function nativeAssignUnitEntryFrame(destination,source){
 frame(destination);frame(source);
 const same=destination.flags===source.flags&&destination.position.every((n,i)=>f(n)===f(source.position[i]))&&f(destination.scale)===f(source.scale)&&(!(destination.flags&2)||destination.axes.every((n,i)=>f(n)===f(source.axes[i])));
 if(!same){destination.flags=source.flags;destination.revision=(destination.revision+1)&65535;destination.position=source.position.map(f);destination.scale=f(source.scale);destination.axes=source.axes.map(f);}
 return destination;
}
// Complete 00504030 + 0040d0c0. Column-major matrices, Float32 product/sum
// order, and unconditional composition are preserved even with flag2 clear.
export function nativeComposeUnitEntryFrames(destination,source){
 frame(destination);frame(source);const m=destination.axes.map(f),other=source.axes.map(f),scaled=source.position.map(n=>mul(f(n),f(destination.scale)));
 destination.position=[0,1,2].map(row=>add(f(destination.position[row]),add(add(mul(m[6+row],scaled[2]),mul(m[3+row],scaled[1])),mul(m[row],scaled[0]))));
 destination.axes=Array.from({length:9},(_,index)=>{const col=Math.floor(index/3),row=index%3;return add(add(mul(other[col*3],m[row]),mul(other[col*3+1],m[3+row])),mul(other[col*3+2],m[6+row]));});
 destination.scale=mul(f(source.scale),f(destination.scale));destination.flags|=source.flags;destination.revision=(destination.revision+1)&65535;return destination;
}
function initialFrame(defaults){
 if(!vector(defaults?.origin)||!Array.isArray(defaults.axes)||defaults.axes.length!==9||!defaults.axes.every(finite))throw Error('Original initialized unit-frame globals required');
 return {flags:0,revision:0,position:defaults.origin.map(f),scale:1,axes:defaults.axes.map(f)};
}
// 006c53c0 -> supplied placement selection -> complete 007e6120.
// Native placement lookup (007e6620) remains the actual asset owner's job.
// No missing/packed-image global value is substituted for a runtime default.
export function nativeBuildUnitEntryFrame(placement,unit,defaults){
 const placementFrame=initialFrame(defaults),worldFrame=initialFrame(defaults);
 nativeAssignUnitEntryFrame(placementFrame,placement);
 const inverse=copy(placementFrame);
 if(inverse.scale===0)throw Error('Original entry placement requires invertible scale');
 const reciprocal=f(1/inverse.scale),negative=f(-reciprocal),p=inverse.position.map(n=>mul(n,negative)),m=inverse.axes;
 inverse.scale=reciprocal;
 inverse.position=[0,1,2].map(col=>add(add(mul(p[2],m[col*3+2]),mul(p[1],m[col*3+1])),mul(p[0],m[col*3])));
 inverse.axes=[m[0],m[3],m[6],m[1],m[4],m[7],m[2],m[5],m[8]];
 nativeAssignUnitEntryFrame(worldFrame,unit);nativeComposeUnitEntryFrames(worldFrame,inverse);
 return {placementFrame,worldFrame};
}
