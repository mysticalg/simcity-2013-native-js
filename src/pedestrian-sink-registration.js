import{nativeRoadKeyArray}from'./road-connection-mask.js';
import{nativeCarSinkPathOffset}from'./car-sink-registration.js';
const f=Math.fround,signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,vector=v=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Number.isFinite(f(n)));
const call=(p,name,...args)=>{if(typeof p?.[name]!=='function')throw Error('Original pedestrian sink owner required: '+name);return p[name](...args);};
function point(position){if(!vector(position))throw Error('Original pedestrian sink target position required');return{path:-1,directionByte:0,amount:0,position:position.map(f)};}
function keys(properties,identity){if(properties===null)return null;if(typeof properties?.get!=='function')throw Error('Original pedestrian sink property view required');const p=properties.get(identity);if(p===null||p.type!==32)return null;if(!Number.isInteger(p.flags)||p.flags<0||p.flags>65535)throw Error('Original pedestrian sink property flags required');return p.flags&0x10?nativeRoadKeyArray(new Map([[identity,p]]),identity):null;}
function rows(map,key){if(!map.has(key))map.set(key,[]);const result=map.get(key);if(!Array.isArray(result)||result.length>=100000)throw Error('Original retained pedestrian target points required');return result;}
//Complete83F3B0: append EVERY matching private connection, preserving scene
//record order and the actual byte at target+3. Vehicle's728D70 usesfirstonly.
export function nativeAppendPedestrianSinkPathPoints(targetPoints,targetIndex,unit,scene,connection){
 if(!(targetPoints instanceof Map)||!signed(targetIndex)||targetIndex<0||!signed(connection)||!Array.isArray(scene?.graph?.pathBindings)||!vector(unit?.frame?.position))throw Error('Original walker sink point/scene ownership required');let count=0;if(scene.graph.pathBindings.length)rows(targetPoints,targetIndex);
 for(const[index,binding]of scene.graph.pathBindings.entries()){
  if(!signed(binding?.connectionType)||!signed(binding.entryPath))throw Error('Original walker connection/path binding required');if(binding.connectionType!==connection)continue;
  const offset=nativeCarSinkPathOffset(unit,scene,binding.entryPath),record=point(offset.map((n,axis)=>f(n+f(unit.frame.position[axis]))));record.connectionByte=index&255;rows(targetPoints,targetIndex).push(record);count++;
 }return count>0;
}
//Actual shared83BEA0 sink/connection columns with walker+C0=83F3B0.
export function nativeAppendCustomPedestrianSinkPoints(map,index,target,unit,scene,p){
 const sinks=keys(scene?.properties,0x0cffe03d);if(sinks===null)return false;const types=keys(scene.properties,0x0cfec186);if(types===null)return false;const kinds=keys(scene.properties,0x0d1a7636)??[],sink=call(p,'sinkForIndex',target.sinkIndex);if(!word(sink?.identity))throw Error('Original pedestrian sink identity required');let result=false;
 for(let n=0;n<sinks.length;n++){if(sinks[n][0]!==sink.identity||(kinds.length===sinks.length&&kinds[n][0]===0x01994745))continue;if(!types[n])throw Error('Original pedestrian connection column shorter than sink array');const connection=call(p,'connectionTypeForKey',types[n][0]);if(!signed(connection))throw Error('Original walker connection type registry required');if(connection!==-1)result=nativeAppendPedestrianSinkPathPoints(map,index,unit,scene,connection);}return result;
}
//Actual840050 callback with walker scenefilter737120, all matching target
//points and83DE20 projection. Shares the genuine core target pool/capacity.
export class NativePedestrianSinkRegistration{
 constructor({core,routing,defaultConnectionType,targetPoints=new Map(),owners,projectionProviders}){
  if(!core?.targetPool||!Array.isArray(core.targetRecords)||typeof routing?.registerTarget!=='function'||!signed(defaultConnectionType)||!(targetPoints instanceof Map)||!owners||['unitReference','unitForIndex','prepareUnitScene','resolveUnitSceneForUnit','sinkForIndex','connectionTypeForKey','contextForSink'].some(key=>typeof owners[key]!=='function'))throw Error('Original walker sink core, scene, POINT routing and registries required');Object.assign(this,{core,routing,defaultConnectionType,targetPoints,owners,projectionProviders});this.register=this.register.bind(this);
 }
 register(targetIndex,unitIndex,bindingIndex,binding){
  if(!signed(targetIndex)||!signed(unitIndex)||!signed(bindingIndex))throw Error('Original walker sink callback indices required');const reference=call(this.owners,'unitReference',unitIndex),pool=this.core.targetPool;
  if(!signed(pool.size)||pool.size<0||!Array.isArray(pool.free))throw Error('Original core target allocator required');if(targetIndex<0||targetIndex>=pool.size||pool.free.includes(targetIndex)||reference===null)return false;if(!Array.isArray(reference)||reference.length!==2||!reference.every(word))throw Error('Original walker sink Unit lifetime reference required');
  const target=this.core.targetRecords[targetIndex];if(!signed(target?.sinkIndex)||!signed(target.capacity))throw Error('Original registered walker target required');const unit=call(this.owners,'unitForIndex',unitIndex);if(!vector(unit?.frame?.position))throw Error('Original walker sink Unit transform required');call(this.owners,'prepareUnitScene',unit,0x418a18b1);const scene=call(this.owners,'resolveUnitSceneForUnit',unit,reference);
  if(scene!==null){let found=nativeAppendCustomPedestrianSinkPoints(this.targetPoints,targetIndex,target,unit,scene,this.owners);if(!found&&this.defaultConnectionType!==-1)found=nativeAppendPedestrianSinkPathPoints(this.targetPoints,targetIndex,unit,scene,this.defaultConnectionType);if(!found)rows(this.targetPoints,targetIndex).push(point(unit.frame.position));}
  const context=call(this.owners,'contextForSink',target.sinkIndex,true);if(context===null)return false;const points=this.targetPoints.get(targetIndex);if(points===undefined)return false;if(!Array.isArray(points)||points.length>100000)throw Error('Original walker target vector required');let registered=false;
  for(let n=0;n<points.length;n++){const amount=points.length>1?Math.trunc(target.capacity/points.length)+(target.capacity%points.length>n?1:0):target.capacity;if(this.routing.registerTarget(context,targetIndex,amount,points[n],this.projectionProviders))registered=true;}return registered;
 }
}
