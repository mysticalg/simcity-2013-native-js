import {nativeVehicleCurvePoseSample} from './vehicle-pose-commit.js';
const f=Math.fround,add=(a,b)=>f(a+b),mul=(a,b)=>f(a*b);
const vector=value=>Array.isArray(value)&&value.length===3&&value.every(n=>Number.isFinite(n)&&Number.isFinite(f(n)));

// Complete 0083bbd0. Spawn side is selected from the source position relative
// to the original curve tangent, including the handler's handedness flag.
// Keep the SSE operation order: the ordinary dot-product reordering changes
// decisions near the curve, and the zero case deliberately differs by side.
export function nativeCarSpawnDirection(controls,parameter,sourcePosition,leftHandTraffic){
 if(!vector(sourcePosition)||typeof leftHandTraffic!=='boolean')throw Error('Original car source position and handedness required');
 const sample=nativeVehicleCurvePoseSample(controls,parameter),dx=f(sourcePosition[0]-sample.position[0]),dy=f(sourcePosition[1]-sample.position[1]),dz=f(sourcePosition[2]-sample.position[2]);
 const lateralY=f(-sample.direction[0]),lateralX=sample.direction[1];
 const inverseLateral=f(1/f(Math.sqrt(add(add(mul(lateralY,lateralY),mul(lateralX,lateralX)),f(1e-8)))));
 const x=mul(inverseLateral,lateralX),y=mul(inverseLateral,lateralY),z=mul(inverseLateral,0);
 const inverseSource=f(1/f(Math.sqrt(add(add(add(mul(dz,dz),mul(dy,dy)),mul(dx,dx)),f(1e-8)))));
 const dot=add(add(mul(mul(dz,inverseSource),z),mul(mul(dy,inverseSource),y)),mul(mul(inverseSource,dx),x));
 return leftHandTraffic?(dot>0?1:0):(dot>0?0:1);
}
