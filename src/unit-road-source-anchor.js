import {unitSourceAnchorOrigin,unitSourceBoundsDefaultScale} from './worker-anchor-runtime.js';
const f=Math.fround;
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const vector=(value,count)=>Array.isArray(value)&&value.length===count&&value.every(finite);
function frame(unit){
 const value=unit?.frame;
 if(!Number.isInteger(value?.flags)||value.flags<0||value.flags>65535||!vector(value.position,3)||value.flags&2&&!vector(value.axes,9)||!finite(value.scale))throw Error('Original Unit source frame required');
 return value;
}
function property(properties,identity){
 if(properties===null)return null;
 if(typeof properties?.get!=='function')throw Error('Original Unit source property owner required');
 const value=properties.get(identity);
 if(value===null)return null;
 if(!Number.isInteger(value?.type)||!Number.isInteger(value.flags)||value.flags<0||value.flags>65535)throw Error('Original typed Unit source property required');
 return value;
}
function scalar(row){
 if(!(row.flags&0x30))return row.value;
 if(!Array.isArray(row.value)||!row.value.length)throw Error('Original nonempty source property storage required');
 return row.value[0];
}

//Complete005CB830 when its actual00F9EFBA Box is present. The unrecorded
//FDD178..180 default-box origin is intentionally not guessed when absent.
export function nativeUnitRoadBounds(properties){
 const box=property(properties,0x00f9efba);
 if(box?.type!==57)throw Error('Original declared Unit bounding box required; runtime default bounds are not recovered');
 const bounds=scalar(box);
 if(!vector(bounds,6))throw Error('Original declared Unit bounding box storage required');
 let scale=unitSourceBoundsDefaultScale;
 const value=property(properties,0x00fba611);
 if(value?.type===13){scale=scalar(value);if(!finite(scale))throw Error('Original Unit visual bounds scale required');scale=f(scale);}
 return scale===unitSourceBoundsDefaultScale?bounds.map(f):bounds.map(value=>f(f(value)*scale));
}

//Complete007AD500 over the actual bounds owner. LocalY is bbox.maxY;
//localX/Z come from the capturedFEB658 vector, not the box center. Float
//multiplication/addition order follows the original SSE instructions.
export function nativeUnitRoadSourceAnchor(unit,{boundsForUnit}={}){
 const transform=frame(unit);
 if(typeof boundsForUnit!=='function')throw Error('Actual Unit source bounds owner required');
 const bounds=boundsForUnit(unit);
 if(!vector(bounds,6))throw Error('Actual Unit source bounds required');
 let [x,,z]=unitSourceAnchorOrigin,y=f(bounds[4]);
 if(transform.flags&2){
  const a=transform.axes.map(f),px=f(x),py=y,pz=f(z);
  x=f(f(f(a[6]*pz)+f(a[3]*py))+f(a[0]*px));
  y=f(f(f(a[1]*px)+f(a[7]*pz))+f(a[4]*py));
  z=f(f(f(a[2]*px)+f(a[8]*pz))+f(a[5]*py));
 }
 const scale=f(transform.scale),position=transform.position.map(f);
 return [f(position[0]+f(scale*x)),f(position[1]+f(y*scale)),f(position[2]+f(scale*z))];
}

//Selected007AF070 path: real module predicate, special-property gate, then
//007AECA0's genuine6382E0=null branch and the complete007AD500 fallback.
//A present graphics service or special0FECF190 path is a different owner.
export function nativeHeadlessUnitRoadSource(unit,{isModuleUnit,propertiesForUnit,boundsForUnit,graphicsService}={}){
 if(!vector(unit?.frame?.position,3))throw Error('Original Unit source position required');
 if(typeof isModuleUnit!=='function')throw Error('Original007AA4F0 module predicate required');
 const module=isModuleUnit(unit);
 if(typeof module!=='boolean')throw Error('Original Unit module predicate result required');
 if(module)return unit.frame.position.map(f);
 if(typeof propertiesForUnit!=='function')throw Error('Actual current Unit visual property owner required');
 const properties=propertiesForUnit(unit),special=property(properties,0x0fecf190);
 if(special?.type===1){
  const value=scalar(special);
  if(typeof value!=='boolean'&&(!Number.isInteger(value)||value<0||value>255))throw Error('Original Unit special source Bool required');
  if(value)throw Error('Original special007AE910/007AD660 source owner is not bound');
 }
 if(graphicsService!==null)throw Error('Original headless6382E0=null source branch required');
 return nativeUnitRoadSourceAnchor(unit,{boundsForUnit});
}
