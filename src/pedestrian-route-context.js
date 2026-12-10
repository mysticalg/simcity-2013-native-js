const f=Math.fround,MAX=f(3.4028234663852886e38),word=value=>Number.isInteger(value)&&value>=0&&value<=0xffffffff;
const list=value=>Array.isArray(value)||(ArrayBuffer.isView(value)&&Number.isInteger(value.length));
const freshCost=()=>({priority:0,index:-1,value:MAX,desired:MAX});
function size(value){if(!Number.isInteger(value)||value<0||value>100000)throw Error('Original pedestrian route table size required');}

//Actual70EF90â†’C2CFC0 base172-byte context. Point costs and per-path target
//rows are distinct native vectors; this does not add Vehicle directional
//tables, modes or congestion to a walker context.
export function nativePedestrianRouteContextConstruct(){
 const nodeCosts=[];return{graph:null,pathWeights:[null,null],nodeCosts,pathTargets:[],allowedKinds:Array(8).fill(0),totalCount:0,field34:0,randomWord68:0xdeadbeef,configuration:{word6c:10,float70:10,float74:1,float78:2},controlByte7c:0,scale80:1,heap:{records:nodeCosts,entries:[]},targetRadius84:30,updated88:0,sourceUnitCache:new Map(),sourceRevisionBase:1,sourceRevision:0,sourceLimits:[1,2],sourceCount:0};
}
//89FD20's16-byte cost record fill, inside C2D360's pointer-base rebinding.
//Stable JavaScript record IDs replace only native allocation addresses.
export function nativeResizePedestrianNodeCosts(state,count){
 size(count);if(!Array.isArray(state?.nodeCosts)||state.heap?.records!==state.nodeCosts||!Array.isArray(state.heap.entries))throw Error('Original pedestrian point-cost/heap alias required');
 if(state.heap.entries.some(id=>!Number.isInteger(id)||id<0||id>=count))throw Error('Pedestrian point table shrink would retain an invalid queued cost');
 while(state.nodeCosts.length<count)state.nodeCosts.push(freshCost());state.nodeCosts.length=count;
}
//C2D3C0â†’713700: AC4930 initializes only the first16 bytes of the20-byte
//path owner: count at+00 and empty target vector at+04/+08/+0C. The trailing word
//at+10 is UNWRITTEN here and is deliberately absent from this representation.
//C2D150/C2D0B0 establish that the initialized FIRST word is the target count.
export function nativeResizePedestrianPathTargets(state,count){size(count);if(!Array.isArray(state?.pathTargets))throw Error('Original pedestrian per-path target table required');while(state.pathTargets.length<count)state.pathTargets.push({count:0,records:[]});state.pathTargets.length=count;}
//89D910 invokes the point virtual before the path virtual, using actual
//graph slot-vector sizes. Node positions and path lengths are other owners.
export function nativeResizePedestrianRouteTables(state,graph){if(state?.graph!==graph||!list(graph?.pointSlots)||!list(graph.pathSlots))throw Error('Actual pedestrian route graph slot owner required');nativeResizePedestrianNodeCosts(state,graph.pointSlots.length);nativeResizePedestrianPathTargets(state,graph.pathSlots.length);}

//Complete consumedC2D240. Its original1024-record preparation precedes
//89D910's exact graph resize; this is not the car2048-record configuration.
export function nativeConfigurePedestrianRouteContext(state,{graph,pathWeights,allowedKinds},properties){
 if(!state?.configuration||!graph||!Array.isArray(pathWeights)||pathWeights.length!==2||!pathWeights.every(list)||!list(allowedKinds)||allowedKinds.length!==8||!Array.from(allowedKinds).every(word)||properties!==null&&typeof properties?.get!=='function')throw Error('Original pedestrian context graph, weights, mask and typed configuration required');
 state.graph=graph;state.pathWeights=[pathWeights[0],pathWeights[1]];nativeResizePedestrianNodeCosts(state,1024);state.totalCount=0;state.field34=0;for(let i=0;i<8;i++)state.allowedKinds[i]=allowedKinds[i];
 if(properties!==null)for(const[identity,type,key]of[[0x0a45647e,9,'word6c'],[0x0a45647f,13,'float70'],[0x0a456480,13,'float74'],[0x0a456481,13,'float78']]){
  const property=properties.get(identity);if(property===null||property.type!==type)continue;
  if(!Number.isInteger(property.flags)||property.flags<0||property.flags>65535)throw Error('Original pedestrian route property storage required');
  const value=property.flags&0x30?property.value?.[0]:property.value;
  if(type===9){if(!Number.isInteger(value)||value< -0x80000000||value>0x7fffffff)throw Error('Original route Int32 value required');state.configuration[key]=value>>>0;}
  else{if(!Number.isFinite(value)||!Number.isFinite(f(value)))throw Error('Original route Float value required');state.configuration[key]=f(value);}
 }
 return state;
}
