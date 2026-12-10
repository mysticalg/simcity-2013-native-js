import {nativeRoadKeyArray} from './road-connection-mask.js';
import {nativeGraphPathCurve} from './graph-construction.js';

const f=Math.fround,signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const vector=value=>Array.isArray(value)&&value.length===3&&value.every(finite);
const call=(providers,name,...args)=>{
 if(typeof providers?.[name]!=='function')throw Error('Original car sink owner required: '+name);
 return providers[name](...args);
};
function keys(properties,identity){
 if(properties===null)return null;
 if(typeof properties?.get!=='function')throw Error('Original car sink scene properties required');
 const property=properties.get(identity);if(property===null)return null;
 if(!Number.isInteger(property?.type))throw Error('Original car sink property type required');
 if(property.type!==32)return null;
 if(!Number.isInteger(property.flags)||property.flags<0||property.flags>65535)throw Error('Original car sink property flags required');
 return property.flags&0x10?nativeRoadKeyArray(new Map([[identity,property]]),identity):null;
}
function point(position){
 if(!vector(position))throw Error('Original car sink target position required');
 // Complete consumed fields of0083B790. Native+3/+8 padding is not read.
 return {path:-1,directionByte:0,amount:0,position:position.map(f)};
}
function frame(unit){
 const value=unit?.frame;
 if(!word(value?.flags)||!vector(value.position)||!finite(value.scale)||
  !Array.isArray(value.axes)||value.axes.length!==9||!value.axes.every(finite))
  throw Error('Original car sink Unit frame required');
 return value;
}

// Complete consumed0083D850: source graph curve at t=0, orientation and
// uniform scale. Translation is performed by its caller00728D70 afterward.
export function nativeCarSinkPathOffset(unit,scene,path){
 const transform=frame(unit),curve=nativeGraphPathCurve(scene?.graph,path);
 let [x,y,z]=curve[0];
 if(transform.flags&2){
  const a=transform.axes;
  [x,y,z]=[f(f(f(x*a[0])+f(y*a[3]))+f(z*a[6])),
   f(f(f(x*a[1])+f(y*a[4]))+f(z*a[7])),
   f(f(f(x*a[2])+f(y*a[5]))+f(z*a[8]))];
 }
 return [x,y,z].map(n=>f(n*f(transform.scale)));
}

// Complete00728D70. Only the FIRST matching connection record is used.
// It appends to this target's retained point vector, rather than registering
// an invented road endpoint or selecting every private path.
export function nativeCarAppendSinkPathPoint(targetPoints,targetIndex,unit,scene,connectionType){
 if(!(targetPoints instanceof Map)||!signed(targetIndex)||targetIndex<0||!signed(connectionType)||
  !Array.isArray(scene?.graph?.pathBindings))throw Error('Original car sink point map and authored scene graph required');
 const binding=scene.graph.pathBindings.find(row=>{
  if(!signed(row?.connectionType)||!signed(row.entryPath))throw Error('Original car sink path binding required');
  return row.connectionType===connectionType;
 });
 if(!binding)return false;
 const offset=nativeCarSinkPathOffset(unit,scene,binding.entryPath),position=frame(unit).position;
 const record=point(offset.map((n,axis)=>f(n+f(position[axis]))));
 if(!targetPoints.has(targetIndex))targetPoints.set(targetIndex,[]);
 const points=targetPoints.get(targetIndex);
 if(!Array.isArray(points)||points.length>=100000)throw Error('Original retained car sink point vector required');
 points.push(record);
 return true;
}

// Complete0083BEA0. The last attempted path result is returned even when an
// earlier matching row succeeded. Optional kind01994745 excludes an entrance
// only when its array count equals the required sink array's count.
export function nativeCarAppendCustomSinkPoints(targetPoints,targetIndex,target,unit,scene,providers){
 const sinks=keys(scene?.properties,0x0cffe03d);if(sinks===null)return false;
 const types=keys(scene.properties,0x0cfec186);if(types===null)return false;
 const kinds=keys(scene.properties,0x0d1a7636)??[];
 const sink=call(providers,'sinkForIndex',target.sinkIndex);
 if(!word(sink?.identity))throw Error('Original car sink identity required');
 let result=false;
 for(let index=0;index<sinks.length;index++){
  if(sinks[index][0]!==sink.identity||(kinds.length===sinks.length&&kinds[index][0]===0x01994745))continue;
  if(!types[index])throw Error('Original car sink connection column is shorter than its sink array');
  const connection=call(providers,'connectionTypeForKey',types[index][0]);
  if(!signed(connection))throw Error('Original car sink connection registry index required');
  if(connection!==-1)result=nativeCarAppendSinkPathPoint(targetPoints,targetIndex,unit,scene,connection);
 }
 return result;
}

// Actual registered840050 callback owner. It shares the core target pool and
// route contexts; no actor is generated here. Scene preparation/resolution
// belongs to the Unit visual owner, including its genuine empty-path result.
export class NativeCarSinkRegistration{
 constructor({core,routing,defaultConnectionType,targetPoints=new Map(),owners,projectionProviders}){
  if(!core?.targetPool||!Array.isArray(core.targetRecords)||typeof routing?.registerTarget!=='function'||
   !signed(defaultConnectionType)||!(targetPoints instanceof Map)||!owners||
   ['unitReference','unitForIndex','prepareUnitScene','resolveUnitSceneForUnit','sinkForIndex',
    'connectionTypeForKey','contextForSink'].some(name=>typeof owners[name]!=='function'))
   throw Error('Original car sink core, routing, scene and registry owners required');
  this.core=core;this.routing=routing;this.defaultConnectionType=defaultConnectionType;
  this.targetPoints=targetPoints;this.owners=owners;this.projectionProviders=projectionProviders;
  this.register=this.register.bind(this);
 }
 register(targetIndex,unitIndex,bindingIndex,binding){
  if(!signed(targetIndex)||!signed(unitIndex)||!signed(bindingIndex))throw Error('Original car sink callback indices required');
  const reference=call(this.owners,'unitReference',unitIndex),pool=this.core.targetPool;
  if(!signed(pool.size)||pool.size<0||!Array.isArray(pool.free))throw Error('Original core target allocator required');
  if(targetIndex<0||targetIndex>=pool.size||pool.free.includes(targetIndex)||reference===null)return false;
  if(!Array.isArray(reference)||reference.length!==2||!reference.every(word))throw Error('Original sink Unit lifetime reference required');
  const target=this.core.targetRecords[targetIndex];
  if(!signed(target?.sinkIndex)||!signed(target.capacity))throw Error('Original registered core sink target required');
  const unit=call(this.owners,'unitForIndex',unitIndex);
  frame(unit);
  // Vehicle+140=0071DAC0 asks the actual visual owner for filter03106C2E.
  call(this.owners,'prepareUnitScene',unit,0x03106c2e);
  const scene=call(this.owners,'resolveUnitSceneForUnit',unit,reference);
  if(scene!==null){
   let found=nativeCarAppendCustomSinkPoints(this.targetPoints,targetIndex,target,unit,scene,this.owners);
   // Complete0083C000, with Vehicle+134=0083B780's actual default field.
   if(!found&&this.defaultConnectionType!==-1)
    found=nativeCarAppendSinkPathPoint(this.targetPoints,targetIndex,unit,scene,this.defaultConnectionType);
   if(!found){
    if(!this.targetPoints.has(targetIndex))this.targetPoints.set(targetIndex,[]);
    const points=this.targetPoints.get(targetIndex);
    if(!Array.isArray(points)||points.length>=100000)throw Error('Original retained car sink point vector required');
    points.push(point(unit.frame.position));
   }
  }
  const context=call(this.owners,'contextForSink',target.sinkIndex,true);
  if(context===null)return false;
  const points=this.targetPoints.get(targetIndex);
  if(points===undefined)return false;
  if(!Array.isArray(points)||points.length>100000)throw Error('Original retained car sink point vector required');
  let registered=false;
  const count=points.length;
  for(let index=0;index<count;index++){
   const amount=count>1?Math.trunc(target.capacity/count)+(target.capacity%count>index?1:0):target.capacity;
   if(this.routing.registerTarget(context,targetIndex,amount,points[index],this.projectionProviders))registered=true;
  }
  return registered;
 }
}
