const f=Math.fround,vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Number.isFinite(f(x))),word16=n=>Number.isInteger(n)&&n>=0&&n<=65535;
//0061ef90 bit20's exact0061f1b1..0061f2f9 transformation, including whole
//004b9550 source copy. The bounds are the FIRST PLAY CELL (core+b0), not
// the whole world. Target size is entry+2b8 (Float07e0ad20 or native5).
export function nativeSpawnUnitTransform(source,offset,targetSize,playCell){
 if(!word16(source?.flags)||!word16(source.revision)||!vector(source.position,3)||!vector(source.basis,9)||!Number.isFinite(source.scale)||!Number.isFinite(f(source.scale))||!vector(offset,3)||!Number.isFinite(targetSize)||!Number.isFinite(f(targetSize))||!vector(playCell,6))throw Error('Original source transform, spawn offsets, target size and first PlayCell required');
 const p=source.position.map(f),b=source.basis.map(f),scale=f(source.scale),size=f(targetSize),d=offset.map((n,i)=>f(f(f(f(n)*f(f(playCell[i+3])-f(playCell[i])))*size)*scale));
 const x=f(f(f(b[0]*d[0])+f(b[6]*d[2]))+f(b[3]*d[1]));
 const y=f(f(f(b[7]*d[2])+f(b[4]*d[1]))+f(b[1]*d[0]));
 const z=f(f(f(b[8]*d[2])+f(b[5]*d[1]))+f(b[2]*d[0]));
 return{flags:source.flags|4,revision:(source.revision+1)&65535,position:[f(p[0]+x),f(p[1]+y),f(p[2]+z)],scale,basis:b};
}
