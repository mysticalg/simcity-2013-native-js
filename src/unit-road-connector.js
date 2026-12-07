import {nativeBuildUnitEntryFrame} from './unit-entry-frame.js';
import {nativeGraphNearestCurve} from './graph-nearest-curve.js';
import {nativeGraphPathCurve} from './graph-construction.js';
import {nativeVehicleCurvePoseSample} from './vehicle-pose-commit.js';
import {nativeBuildUnitPathGraph,nativeUnitPathGraphBuilder} from './unit-path-loader.js';
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),vector=v=>Array.isArray(v)&&v.length===3&&v.every(finite),MAX=f(3.4028234663852886e38),EPS=f(1e-8),SIDE_EPS=f(1/65536);
// Captured import descriptor 00dd4ee8 maps thunk 00cee5dc to MSVCR90's
// __libm_sse2_asin. The source applies asin, not tan, to this read-only double.
export const NATIVE_UNIT_CONNECTOR_SLOPE_ARGUMENT=0.08726646192371845;
const slope=f(Math.asin(NATIVE_UNIT_CONNECTOR_SLOPE_ARGUMENT));
function frame(value){if(!Number.isInteger(value?.flags)||value.flags<0||value.flags>65535||!vector(value.position)||!finite(value.scale)||!Array.isArray(value.axes)||value.axes.length!==9||!value.axes.every(finite))throw Error('Original connector unit frame required');return value;}
function consumers(providers,keys){if(!providers||keys.some(key=>typeof providers[key]!=='function'))throw Error('Original unit connector consumers required');}
// Complete 006c89f0: metadata slots are scanned without inventing an active
// path or filtering a negative kind beyond the source comparison.
export function nativeUnitGraphHasConnection(graph,key,providers){
 if(!word(key)||!Array.isArray(graph?.nodeKinds)||!graph.nodeKinds.every(word))throw Error('Original connector metadata required');consumers(providers,['connectionTypeForKey']);
 const type=providers.connectionTypeForKey(key);if(!signed(type))throw Error('Original connector type index required');return graph.nodeKinds.some(kind=>(kind|0)===type);
}
// Complete 007e4850 -> 007e4f20 rectangle/front-edge geometry.
export function nativeUnitFootprintEntry(width,depth){
 if(!finite(width)||!finite(depth))throw Error('Original unit footprint dimensions required');const x=mul(f(width),f(.5)),y=mul(f(depth),f(.5)),negativeX=f(-x);
 return [add(mul(sub(x,negativeX),f(.5)),negativeX),y,0];
}
function worldEntry(position,transform){
 frame(transform);const m=transform.axes.map(f),[x,y,z]=position;let result=position;
 if(transform.flags&2)result=[add(add(mul(m[6],z),mul(m[3],y)),mul(m[0],x)),add(add(mul(m[4],y),mul(m[7],z)),mul(m[1],x)),add(add(mul(m[8],z),mul(m[2],x)),mul(m[5],y))];
 return result.map((n,i)=>add(f(transform.position[i]),mul(f(transform.scale),n)));
}
// Complete 006c8a40. It normalizes the supplied direction IN PLACE, then
// chooses the original half-width side from the source point's signed dot.
export function nativeUnitRoadEdgeOffset(origin,width,source,position,direction){
 if(!vector(origin)||!finite(width)||![source,position,direction].every(vector))throw Error('Original road-edge offset inputs required');
 const inverse=f(1/f(Math.sqrt(add(add(add(mul(direction[0],direction[0]),mul(direction[1],direction[1])),mul(direction[2],direction[2])),EPS))));
 for(let i=0;i<3;i++)direction[i]=mul(f(direction[i]),inverse);
 const negativeX=f(-direction[0]),lateralInverse=f(1/f(Math.sqrt(add(add(mul(negativeX,negativeX),mul(direction[1],direction[1])),EPS)))),lateral=[mul(lateralInverse,direction[1]),mul(negativeX,lateralInverse),mul(lateralInverse,0)];
 const dot=add(add(mul(sub(source[2],position[2]),lateral[2]),mul(sub(source[1],position[1]),lateral[1])),mul(sub(source[0],position[0]),lateral[0]));
 if(Math.abs(dot)<=SIDE_EPS)return origin.map(f);
 const half=mul(f(width),f(.5)),signedHalf=dot<0?f(-half):half;return lateral.map(n=>mul(n,signedHalf));
}
function localPoint(position,transform){
 frame(transform);let p=position.map((n,i)=>sub(n,f(transform.position[i])));if(transform.scale===0)throw Error('Original connector unit scale must be invertible');
 if(f(transform.scale)!==1){const inverse=f(1/f(transform.scale));p=p.map(n=>mul(n,inverse));}
 if(transform.flags&2){const m=transform.axes.map(f),[x,y,z]=p;p=[add(add(mul(m[1],y),mul(m[2],z)),mul(m[0],x)),add(add(mul(m[4],y),mul(m[5],z)),mul(m[3],x)),add(add(mul(m[7],y),mul(m[8],z)),mul(m[6],x))];}
 return p;
}
// Complete 006c9550 control/geometry, composed with the original entry-frame,
// curve query/sample and edge helpers. Asset registry/placement lookups are
// actual owner inputs. No missing initialized global is silently replaced.
export function nativeGenerateUnitRoadConnector(state,unit,builder,key,providers){
 if(!word(key)||!word(unit?.definitionId)||!vector(state?.frameDefaults?.origin)||typeof builder?.createPath!=='function'||typeof builder.finalizePath!=='function')throw Error('Original unit road connector owner required');
 consumers(providers,['connectionTypeForKey','unitGeometryDefinition','placementFrameForUnit']);
 const type=providers.connectionTypeForKey(key);if(!signed(type))throw Error('Original connector type index required');
 // unit+0 is a runtime definition INDEX, not a hashed resource identity.
 const definition=providers.unitGeometryDefinition(unit.definitionId),entry=nativeUnitFootprintEntry(definition?.width,definition?.depth),placement=providers.placementFrameForUnit(unit);
 const {worldFrame}=nativeBuildUnitEntryFrame(placement,unit.frame,state.frameDefaults),source=worldEntry(entry,worldFrame);
 if(providers.nearestCurve!==undefined&&typeof providers.nearestCurve!=='function')throw Error('Original connector nearest-curve consumer required');
 const hit=providers.nearestCurve?providers.nearestCurve(source,MAX):nativeGraphNearestCurve(state.roadGraph,source,MAX,Array(8).fill(0));
 let roadPoint=source;
 if(hit!==null){
  if(!Number.isInteger(hit?.segmentIndex)||hit.segmentIndex<0||!finite(hit.parameter))throw Error('Original connector road hit required');
  const sample=nativeVehicleCurvePoseSample(nativeGraphPathCurve(state.roadGraph,hit.segmentIndex),hit.parameter),node=state.roadGraph.paths[hit.segmentIndex].nodeRecord,kind=state.roadGraph.nodeKinds[node]|0;
  consumers(providers,['roadDefinitionForType']);const road=providers.roadDefinitionForType(kind);
  const offset=nativeUnitRoadEdgeOffset(state.frameDefaults.origin,road?.width,source,sample.position,sample.direction);roadPoint=sample.position.map((n,i)=>add(offset[i],n));
 }
 const point=localPoint(roadPoint,unit.frame),horizontal=add(mul(point[1],point[1]),mul(point[0],point[0])),vertical=mul(point[2],point[2]);
 const points=[point];if(vertical>mul(mul(slope,slope),horizontal)&&horizontal>mul(vertical,SIDE_EPS))points.push([0,0,point[2]]);points.push(state.frameDefaults.origin.map(f));
 const paths=builder.createPath(type,points,0xf44f784a,0xc186da37);
 if(!Array.isArray(paths)||paths.length!==points.length-1||!paths.every(n=>Number.isInteger(n)&&n>=0))throw Error('Original generated connector paths required');
 for(const path of paths)builder.finalizePath(path);
 return {connectionType:type,paths};
}
// The original scene creator ignores the authored-loader status before its
// default-connection check. Empty/absent authored paths can still receive the
// genuine generated entrance; they are not manufactured into authored paths.
export function nativeBuildConnectedUnitPathScene(properties,creationFilter,state,unit,key,providers){
 consumers(providers,['connectionTypeForKey']);
 const scene=nativeBuildUnitPathGraph(properties,creationFilter,providers.connectionTypeForKey);
 const generatedConnection=!nativeUnitGraphHasConnection(scene.graph,key,providers);
 if(generatedConnection)nativeGenerateUnitRoadConnector(state,unit,nativeUnitPathGraphBuilder(scene.graph,scene.pathSamples,providers.connectionTypeForKey),key,providers);
 return {...scene,generatedConnection};
}
