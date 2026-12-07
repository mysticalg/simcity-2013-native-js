import {nativeReadRoadPropertyArrays} from './road-property-arrays.js';
import {nativeRoadKeyArray} from './road-connection-mask.js';
import {nativeGraphConstruct,nativeGraphPathCurve} from './graph-construction.js';
import {nativeGraphAddPoints} from './graph-point-creation.js';
import {nativeGraphAddPolyline} from './graph-polyline-creation.js';
import {nativeLaneCurveSamples} from './lane-distance.js';
const f=Math.fround,signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const vector=v=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Number.isFinite(f(n)));
function array(properties,identity,type){
 if(properties===null)return null;
 if(typeof properties?.get!=='function')throw Error('Original authored-path properties required');
 const property=properties.get(identity);if(property===null)return null;
 if(!Number.isInteger(property?.type))throw Error('Original authored-path property type required');
 if(property.type!==type)return null;
 if(!Number.isInteger(property.flags)||property.flags<0||property.flags>65535)throw Error('Original authored-path property flags required');
 if(!(property.flags&0x10))return null;
 if(!Array.isArray(property.value)||property.value.length>100000||!property.value.every(type===9?signed:vector))throw Error('Original authored-path array values required');return property.value;
}
// Read-only adapters retain the native owning-container boundary. Inheriting
// a later parallel array from a different owner cannot silently align it.
export function nativeUnitPathProperties(source,root){
 if(source?.format!==1||!source.containers||typeof root!=='string'||!source.containers[root])throw Error('Original authored-path property containers required');
 const bound=new Map();
 function container(name){
  if(bound.has(name))return bound.get(name);
  if(!source.containers[name])throw Error('Missing original authored-path parent');
  const value={get:identity=>value.getOwned(identity)?.value??null,getOwned(identity){
   if(!word(identity))throw Error('Original authored-path property identity required');
   const seen=new Set();
   for(let current=name;current!==null;current=source.containers[current].parent){
    if(seen.has(current)||!source.containers[current])throw Error('Cyclic or missing original authored-path parent');seen.add(current);
    const field=source.containers[current].properties?.[identity.toString(16).padStart(8,'0')];if(field!==undefined)return {owner:container(current),value:field};
   }
   return null;
  }};bound.set(name,value);return value;
 }
 return container(root);
}

// Complete 0082ac50 control + 008230c0 creation filter. Graph creation,
// tangent assignment and finalization go to the actual owning graph adapter.
// Results are original status codes: 2 absent, 1 invalid, 0 completed.
export function nativeLoadUnitPaths(properties,creationFilter,providers){
 if(!word(creationFilter)||!providers||['getGraph','connectionTypeForKey','createPath','setTangent','finalizePath'].some(key=>typeof providers[key]!=='function'))throw Error('Original authored-path graph consumers required');
 const ranges=array(properties,0x0caa6841,9);if(ranges===null)return 2;
 const positions=array(properties,0x0caa680d,49),tangents=array(properties,0x0cb00ed8,49),indices=array(properties,0x0caa6832,9);
 if(!positions?.length||positions.length!==tangents?.length)return 1;
 const parallel=nativeReadRoadPropertyArrays(properties,[{identity:0x0cc8fe7a,type:32},{identity:0x0d9a4e54,type:0x80000020},{identity:0x0d9aa2bb,type:0x80000020}]);
 let types=parallel.values[0],count=parallel.count;
 if(!count){types=nativeRoadKeyArray(properties,0x0cc8fe7a);count=types.length;}
 const creation=parallel.values[1]??null,sides=parallel.values[2]??null;
 if(ranges.length&1)return 1;
 const graph=providers.getGraph();let cursor=0;
 for(let row=0;row<ranges.length/2;row++){
  const start=ranges[row*2],end=ranges[row*2+1],size=end-start+1;
  if(start<0||start>=positions.length||end<0||end>=positions.length)return 1;
  if(size<1)throw Error('Reversed original authored-path range exceeds verified storage scope');
  let type=0;
  if(row<count){if(!Array.isArray(types?.[row])||types[row].length!==3||!types[row].every(word))throw Error('Original authored connection Key required');type=providers.connectionTypeForKey(types[row][0]);if(!signed(type))throw Error('Original authored connection type index required');}
  const creationKey=creation===null?0xf44f784a:creation[row]?.[0];if(!word(creationKey))throw Error('Original authored-path creation Key required');
  if(type===-1||(creationFilter!==0&&creationFilter!==creationKey)){cursor+=size;continue;}
  const points=[];
  for(let i=start;i<=end;i++){const index=indices?.[i];if(!Number.isInteger(index)||index<0||index>=positions.length)throw Error('Original authored-path point index required');points.push(positions[index].map(f));}
  const sideKey=sides===null?0xc186da37:sides[row]?.[0];if(!word(sideKey))throw Error('Original authored-path side Key required');
  const paths=providers.createPath(type,points,creationKey,sideKey);
  if(!Array.isArray(paths)||paths.length!==size-1||paths.some(path=>!Number.isInteger(path)||path<0||path>=graph.paths.length))throw Error('Original authored-path output identities required');
  if(paths.length){
   const first=graph.paths[paths[0]]?.tangents?.[0];if(!Number.isInteger(first)||first<0||!vector(tangents[cursor]))throw Error('Original authored start tangent required');
   providers.setTangent(first,tangents[cursor].map(f));cursor++;
   for(let index=0;index<paths.length;index++){
    const path=paths[index],endTangent=graph.paths[path]?.tangents?.[1];if(!Number.isInteger(endTangent)||endTangent<0||!vector(tangents[cursor+index]))throw Error('Original authored end tangent required');
    providers.setTangent(endTangent,tangents[cursor+index].map(f));providers.finalizePath(path);
   }
   cursor+=paths.length;
  }
 }
 return 0;
}

// Actual 00d25854 graph-builder methods: 006c4de0 / 0082b0b0 /
// 006c6b10 / 008298d0. The create callback deliberately ignores creation
// and side keys after the loader has applied its filter. It adds fresh points
// before the original polyline helper. Tangent writes do not refresh the
// separate path-length table: finalization here only builds vehicle samples.
export function nativeUnitPathGraphBuilder(graph,pathSamples,connectionTypeForKey){
 if(!Array.isArray(graph?.paths)||!Array.isArray(pathSamples)||typeof connectionTypeForKey!=='function')throw Error('Original unit-path graph owner and connection registry required');
 return {
  getGraph:()=>graph,connectionTypeForKey,
  createPath(type,points){const result=nativeGraphAddPolyline(graph,type,nativeGraphAddPoints(graph,points));graph.pathBindings=graph.nodeKinds.map((connectionType,node)=>({connectionType:connectionType|0,entryPath:graph.metadataPathEnds[node][0],exitPath:graph.metadataPathEnds[node][1]}));return result.paths;},
  setTangent(index,value){if(index<0||index>=graph.tangentCount||!vector(value))throw Error('Original unit-path tangent storage required');graph.tangents[index]=value.map(f);},
  finalizePath(path){while(pathSamples.length<=path)pathSamples.push(null);pathSamples[path]=nativeLaneCurveSamples(nativeGraphPathCurve(graph,path));},
 };
}
export function nativeBuildUnitPathGraph(properties,creationFilter,connectionTypeForKey){
 const graph=nativeGraphConstruct(),pathSamples=[],builder=nativeUnitPathGraphBuilder(graph,pathSamples,connectionTypeForKey);
 const status=nativeLoadUnitPaths(properties,creationFilter,builder);
 graph.pathBindings=graph.nodeKinds.map((connectionType,node)=>({connectionType:connectionType|0,entryPath:graph.metadataPathEnds[node][0],exitPath:graph.metadataPathEnds[node][1]}));
 return {status,graph,pathSamples};
}
