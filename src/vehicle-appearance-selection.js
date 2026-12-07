const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const vector=p=>Array.isArray(p)&&p.length===3&&p.every(finite);
// Indexed-instance visibility and model choice from 00c14d50. This does not
// allocate scene instances or invent camera scales/paint/transform producers.
// Frame flags/position belong to the original native transform owner.
export function nativeSelectIndexedVehicleModel(appearance,frame,camera,{visibilityScale,lodScale}={}){
 if(!Number.isInteger(appearance?.modelCount)||appearance.modelCount<1||appearance.modelCount>4||!Array.isArray(appearance.thresholds)||appearance.thresholds.length>65536||!appearance.thresholds.every(finite)||!finite(appearance.maximumDistance)||!Number.isInteger(frame?.flags)||frame.flags<0||frame.flags>0xffffffff||!vector(frame.position)||!vector(camera)||!finite(visibilityScale)||!finite(lodScale))throw Error('Original vehicle appearance, native frame, camera and scales required');
 if(!(frame.flags&4))return null;
 const x=f(f(camera[0])-f(frame.position[0])),y=f(f(camera[1])-f(frame.position[1])),z=f(f(camera[2])-f(frame.position[2]));
 const xx=f(x*x),yy=f(y*y),zz=f(z*z),count=appearance.thresholds.length;
 // The native no-threshold branch accumulates x,z,y; the LOD branch y,z,x.
 const distanceSquared=count?f(f(yy+zz)+xx):f(f(xx+zz)+yy);
 const maximum=f(f(f(f(appearance.maximumDistance)*f(appearance.maximumDistance))*f(visibilityScale))*f(visibilityScale));
 if(!(distanceSquared<maximum))return null;
 if(!count)return 0;
 const scaled=f(distanceSquared*f(f(lodScale)*f(lodScale)));
 let index=count-1;
 while(index>=0){const threshold=f(appearance.thresholds[index]);if(scaled>=f(threshold*threshold))break;index--;}
 const model=index+1;return model<appearance.modelCount?model:null;
}

// 0067fda0's misc vector. The original byte producer and Vehicle predicate
// remain explicit owners. Constant00cfa0ec is captured Float(1/255).
export function nativeVehiclePaintParameters(paintByte,vehiclePredicate){
 if(!Number.isInteger(paintByte)||paintByte<0||paintByte>255||typeof vehiclePredicate!=='boolean')throw Error('Original scene paint byte and Vehicle predicate required');
 return [f(paintByte*0.003921568859368563),1,vehiclePredicate?1:0,1];
}

// Bind already recovered model order to native choice without index0 fallback.
export function nativeVehicleAppearanceSelection(catalog){
 const source=catalog?.selection;
 if(!Array.isArray(catalog?.models)||catalog.models.length<1||catalog.models.length>4||source?.routine!=='00c14d50'||!Array.isArray(source.thresholds)||!source.thresholds.every(finite)||!finite(source.maximumDistance))throw Error('Recovered original vehicle selection catalogue required');
 return {modelCount:catalog.models.length,thresholds:[...source.thresholds],maximumDistance:source.maximumDistance};
}
