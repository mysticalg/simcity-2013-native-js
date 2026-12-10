import {nativeGraphPathRing} from './graph-path-ring.js';
import {nativePreparePedestrianRouteWeights} from './pedestrian-route-weights.js';
import {pedestrianRoadSideAxis} from './pedestrian-road-side-runtime.js';
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b);
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,vector=v=>Array.isArray(v)&&v.length===3&&v.every(finite);
const TILT_THRESHOLD=f(.9961947202682495);
function boolean(properties,key){const row=properties?.get(key)??null;if(row===null||row.type!==1)return false;const value=row.flags&0x30?row.value?.[0]:row.value;if(typeof value==='boolean')return value;if(!Number.isInteger(value)||value<0||value>255)throw Error('Original registered walker road Boolean byte required');return value!==0;}
//Complete89C080. These are actual registered road VISUAL properties.
export function nativePedestrianRoadFlags(definition){if(!definition||!(definition.properties===null||typeof definition.properties?.get==='function'))throw Error('Actual registered walker road visual definition required');return((boolean(definition.properties,0xe8147c4e)?0x20000000:0)|(boolean(definition.properties,0x9ea3d8c9)?0x40000000:0))>>>0;}
//Shared89D5E0 constructor used by713A10. Capacity20 is allocator storage,
//not twenty live pedestrians; both actual logical queues begin empty.
export function nativeConstructPedestrianPrimaryPath(){return{nodes:[0,0],nodeGenerations:[0,0],generation:-1,styleIndex:-1,queues:[[],[]]};}
//749D90 fresh special row. Unwritten native allocator/storage words are
//not represented as fabricated gameplay fields.
export function nativeConstructPedestrianSpecialNode(){return{identity:-1,records:[],members:[],flag24:0,field28:0,mode:3,previousMode:3};}
function direction(graph,path){const[a,b]=graph.paths[path].nodes.map(node=>graph.nodePositions[node]);if(![a,b].every(vector))throw Error('Actual walker road endpoint positions required');const d=b.map((n,i)=>sub(n,a[i])),inverse=f(1/f(Math.sqrt(add(add(add(mul(d[2],d[2]),mul(d[1],d[1])),mul(d[0],d[0])),f(1e-8)))));return d.map(n=>mul(n,inverse));}
const tilted=d=>Math.abs(add(add(mul(d[2],pedestrianRoadSideAxis[2]),mul(d[0],pedestrianRoadSideAxis[0])),mul(d[1],pedestrianRoadSideAxis[1])))>TILT_THRESHOLD;
function side(d){const[x,y,z]=d,[a,b,c]=pedestrianRoadSideAxis;return[sub(mul(y,c),mul(z,b)),sub(mul(z,a),mul(x,c)),sub(mul(x,b),mul(y,a))];}
//Fresh8412E0→74A390→840C50 source branch over the actual current City
//graph. All active rows receive real nodes/generations/styles.73B860 writes
//the six direction/side floats, forced-mode word and89C080 flags before
//use. Its two scheduling words remain explicitly unwritten until747820.
//This constructor owns no contexts or actors, so the source's context
//notification and changed-actor vectors are genuinely empty here.
export function nativeConstructPedestrianPublicState(graph,manager,roadStyles,definitionForKind){
 if(!Array.isArray(graph?.paths)||!Array.isArray(graph.pointSlots)||!Array.isArray(graph.pathSlots)||graph.paths.length!==graph.pathSlots.length||!graph.pointSlots.every(n=>word(n)&&!(n&1))||!graph.pathSlots.every(n=>word(n)&&!(n&1))||manager?.graph!==graph||manager.graphChangeCount!==graph.changeCount||!(manager.nodes instanceof Map)||!Array.isArray(roadStyles)||typeof definitionForKind!=='function')throw Error('Actual fresh active walker City graph, manager and definitions required');
 const primary=graph.paths.map((path,index)=>{if(!Array.isArray(path.nodes)||path.nodes.length!==2||!path.nodes.every(n=>Number.isInteger(n)&&n>=0&&n<graph.pointSlots.length))throw Error('Actual walker graph path endpoint identities required');const row=nativeConstructPedestrianPrimaryPath();row.nodes=[...path.nodes];row.nodeGenerations=row.nodes.map(n=>graph.pointSlots[n]);row.generation=graph.pathSlots[index];row.styleIndex=graph.nodeKinds[path.nodeRecord]|0;return row;});
 const publicStats=primary.map((row,path)=>{const d=direction(graph,path);return{direction:d,side:side(d),mode:null,previousMode:null,forcedMode:null,flags:null};});
 //All paths appear in840C50's affected-path vector on first registration;
 //the final73B860 pass therefore sees initialized neighbor directions.
 //There are no observers/actors in this fresh constructor branch.
 for(const[path,row]of primary.entries()){
  const stats=publicStats[path];stats.forcedMode=tilted(stats.direction)?3:0;
  for(const endpoint of[0,1])for(const encoded of nativeGraphPathRing(graph,path,endpoint,0,4).encoded){
   const next=encoded>>1;if(next===path)continue;
   if(tilted(stats.direction))publicStats[next].forcedMode=3;
   else if(tilted(publicStats[next].direction))stats.forcedMode=3;
  }
  if(row.styleIndex>=0&&row.styleIndex<roadStyles.length)stats.flags=nativePedestrianRoadFlags(definitionForKind(row.styleIndex));
 }
 const special=graph.pointSlots.map((_,node)=>{const row=nativeConstructPedestrianSpecialNode();if(manager.nodes.has(node))row.identity=node;return row;}),pathWeights=[graph.pathSlots.map(()=>0),graph.pathSlots.map(()=>0)];
 const state={roadGraph:graph,primary,publicProfiles:primary,publicStats,special,pathWeights,roadStyles,contexts:[],pointReferences:graph.pointSlots.map(value=>[value,-1]),maskRefreshPending:true};
 nativePreparePedestrianRouteWeights(state,graph);return state;
}
