import{nativeGraphPathCurve}from'./graph-construction.js';
import{nativeVehicleRouteRandomInteger}from'./vehicle-route-random.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const add=(a,b)=>f(a+b),mul=(a,b)=>f(a*b),bits=value=>{const view=new DataView(new ArrayBuffer(4));view.setFloat32(0,value,true);return view.getUint32(0,true);},fromBits=value=>{const view=new DataView(new ArrayBuffer(4));view.setUint32(0,value,true);return view.getFloat32(0,true);};
//Complete7460e0: cache one selected graph metadata identity on actor+158.
//The original fallback draws among ALL metadata records when none match;
//it does not fabricate a matching connection or filter allocation slots.
export function nativeSelectPedestrianUnitMetadata(graph,kind,actor,roadRandom,unitForReference){
 if(!Array.isArray(graph?.nodeSlots)||!Array.isArray(graph.nodeKinds)||graph.nodeKinds.length<graph.nodeSlots.length||!signed(kind)||!signed(actor?.field158)||typeof unitForReference!=='function')throw Error('Original pedestrian metadata selection state required');
 if(actor.field158!==-1)return actor.field158;
 unitForReference(actor.sourceReference);
 const matches=[];for(let i=0;i<graph.nodeSlots.length;i++)if((graph.nodeKinds[i]|0)===kind)matches.push(i);
 const selected=nativeVehicleRouteRandomInteger(roadRandom,matches.length||graph.nodeSlots.length);actor.field158=matches.length?matches[selected]:selected;return actor.field158;
}
//Complete73d9c0: preserve the first/last range and native strict short test.
export function nativePedestrianUnitEndpointPath(graph,node,direction){
 if(![0,1].includes(direction)||!Array.isArray(graph?.metadataPathEnds)||!Array.isArray(graph.pathLengths)||!signed(node)||node<0)throw Error('Original pedestrian metadata endpoint state required');
 const range=graph.metadataPathEnds[node];if(!Array.isArray(range)||range.length!==2||!range.every(n=>signed(n)&&n>=0&&n<graph.pathLengths.length))throw Error('Original pedestrian metadata endpoint range required');
 let path=range[direction],end=range[direction^1],step=direction===0?1:-1;
 for(let visited=0;;visited++){
  if(visited>graph.pathLengths.length||!finite(graph.pathLengths[path]))throw Error('Original pedestrian endpoint path range is invalid');
  if(!(f(graph.pathLengths[path])<2**-16)||path===end)return path;path+=step;
 }
}
//Complete73cc40: the walker deliberately linearizes an authored tangent path.
export function nativePedestrianUnitPathCurve(graph,path){
 const curve=nativeGraphPathCurve(graph,path),tangents=graph.paths[path].tangents;
 if(tangents[0]!==-1||tangents[1]!==-1){const a=f(2/3),b=f(1/3);for(let axis=0;axis<3;axis++){curve[1][axis]=add(mul(curve[0][axis],a),mul(curve[3][axis],b));curve[2][axis]=add(mul(curve[0][axis],b),mul(curve[3][axis],a));}}
 return curve;
}
//73de00/73de60 lower bounds compare raw previousParameter. Both insert
//before equal positions.742870 copies the stack record's20bytes by value.
export function nativeInsertPedestrianUnitQueue(queue,record,direction){
 if(![0,1].includes(direction)||!Array.isArray(queue)||queue.length>=100000||!Array.isArray(record)||record.length!==5||!record.every(word)||queue.some(row=>!Array.isArray(row)||row.length!==5||!row.every(word)))throw Error('Original pedestrian five-word queue storage required');
 const parameter=fromBits(record[0]);if(!finite(parameter))throw Error('Original pedestrian queue insertion parameter required');let first=0,count=queue.length;
 while(count>0){const half=count>>1,index=first+half,value=fromBits(queue[index][0]);if(!finite(value))throw Error('Original existing pedestrian queue parameter required');if(direction===0?value>parameter:parameter>value){first=index+1;count-=half+1;}else count=half;}
 queue.splice(first,0,record.slice());return first;
}
//Complete749950 control and represented owners. Ordinary outbound creation
//uses742650's exact default(1,.5). The inbound existing-pose projection stays
//with its real native consumer; no nearest endpoint is substituted for it.
export function nativeAttachPedestrianUnitPath(state,kind,graph,id,source,actor,direction,prepare,providers){
 if(!signed(kind)||kind<0||!Array.isArray(state?.roadStyles)||kind>=state.roadStyles.length)return false;
 if(!signed(id)||id<0||![0,1].includes(direction)||typeof prepare!=='boolean'||!Array.isArray(source?.pathRows)||!Array.isArray(graph?.pathSlots)||!providers||['unitForReference','getCommon'].some(key=>typeof providers[key]!=='function'))throw Error('Original pedestrian private attachment state required');
 const node=nativeSelectPedestrianUnitMetadata(graph,kind,actor,state.roadRandom,providers.unitForReference);if(node===-1)return false;
 const path=nativePedestrianUnitEndpointPath(graph,node,direction),common=providers.getCommon(id);if(!common)throw Error('Original attaching pedestrian common record required');common.queueIdentity=path*2|direction;
 while(source.pathRows.length<graph.pathSlots.length)source.pathRows.push({queues:[[],[]],ownerType:-1});
 const[first,last]=graph.metadataPathEnds[node];if(!signed(source.pathRows[first]?.ownerType))throw Error('Original private style-cache storage required');
 if(source.pathRows[first].ownerType<0&&first<=last)for(let index=first;index<=last;index++){if(!source.pathRows[index])throw Error('Original metadata private row range required');source.pathRows[index].ownerType=kind;}
 actor.curve04=nativePedestrianUnitPathCurve(graph,path);
 if(prepare){
  const unit=providers.unitForReference(actor.sourceReference);
  if(unit!==null){
   let initial={parameter:direction===0?0:1,lateral:.5};
   if(direction===0){if(typeof providers.projectAttachedEntry!=='function')throw Error('Original742650 existing-entry projection owner required');initial=providers.projectAttachedEntry(actor,id,true,unit.frame);}
   if(!finite(initial?.parameter)||!finite(initial.lateral))throw Error('Original pedestrian private entry parameters required');
   const row=source.pathRows[path],parameter=f(initial.parameter),lane=f(initial.lateral);if(!Array.isArray(row?.queues)||row.queues.length!==2)throw Error('Original pedestrian directional private queues required');
   nativeInsertPedestrianUnitQueue(row.queues[direction],[bits(parameter),bits(parameter),bits(lane),bits(lane),id],direction);
  }
 }
 return true;
}
