import {nativeRoadKeyArray} from './road-connection-mask.js';
import {nativeGraphPathCurve} from './graph-construction.js';
import {nativeLaneDistanceAt,nativeLaneParameterAt} from './lane-distance.js';
import {nativeVehicleRouteRandomInteger} from './vehicle-route-random.js';
import {nativeVehicleQueueInsertion} from './vehicle-queue-insert.js';
const f=Math.fround,signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const short=n=>(n<<16)>>16,byte=n=>(n<<24)>>24;
function consumers(providers,keys){if(!providers||keys.some(key=>typeof providers[key]!=='function'))throw Error('Original unit attachment consumers required');}
function records(queue){if(!Array.isArray(queue)||queue.length>100000||queue.some(row=>!Array.isArray(row)||row.length!==5||!row.every(word)))throw Error('Original unit-path queue records required');return queue;}
function bits(n){const view=new DataView(new ArrayBuffer(4));view.setFloat32(0,n,true);return view.getUint32(0,true);}
function fromBits(n){const view=new DataView(new ArrayBuffer(4));view.setUint32(0,n,true);return view.getFloat32(0,true);}
function waitingState(source){if(!Array.isArray(source?.waiting)||source.waiting.length>100000||!source.waiting.every(signed))throw Error('Original source waiting list required');}
function keyArray(properties,key){
 if(properties===null)return null;
 if(typeof properties?.get!=='function')throw Error('Original unit attachment properties required');
 const property=properties.get(key);if(property===null)return null;
 if(!Number.isInteger(property?.type))throw Error('Original unit attachment property type required');
 if(property.type!==32)return null;
 if(!Number.isInteger(property.flags)||property.flags<0||property.flags>65535)throw Error('Original unit attachment property flags required');
 return property.flags&0x10?nativeRoadKeyArray(properties,key):null;
}

// Complete 00729310 for the two directional queues used by vehicle motion.
// Read from the back: the first matching occupied interval owns the output.
export function nativeCarFindUnitPathBlocker(queue,samples,id,lane,direction,start,end,providers){
 records(queue);consumers(providers,['getActor']);
 if(!signed(id)||id<0||!signed(lane)||![0,1].includes(direction)||![start,end].every(finite))throw Error('Original unit-path blocker interval required');
 start=f(start);end=f(end);
 for(let index=queue.length-1;index>=0;index--){
  const row=queue[index],other=row[4]|0;if(other<0||other===id)continue;
  const actor=providers.getActor(other);
  if(!Array.isArray(actor?.laneBytes)||actor.laneBytes.length!==3||!actor.laneBytes.every(n=>Number.isInteger(n)&&n>=0&&n<=255))throw Error('Original blocker lane byte required');
  if(byte(actor.laneBytes[2])!==lane)continue;
  const parameter=fromBits(row[0]);if(!finite(parameter)||!finite(actor.field170))throw Error('Original blocker parameter/extent required');
  const distance=f(nativeLaneDistanceAt(samples,parameter,direction)+f(actor.field170));
  const rear=distance>0?nativeLaneParameterAt(samples,distance,direction).parameter:direction===0?0:1;
  const occupied=direction===0?(parameter>start&&parameter<=end)||(rear>start&&rear<=end):(parameter<start&&parameter>=end)||(rear<=start&&rear>=end);
  if(occupied)return {agentId:other,parameter,extent:distance<0?f(f(actor.field170)-distance):f(actor.field170)};
 }
 return null;
}

// Complete 00727ac0 / 007262e0. A duplicate wait has NO pose/flag/list effects.
// -100000 is the read-only float at 00d26b24 in the verified executable.
export function nativeCarAddUnitWait(state,source,actor,common,id){
 waitingState(source);if(!signed(id)||id<0||!word(actor?.flags)||!Array.isArray(state?.waitingUpdates)||state.waitingUpdates.length>100000||!common)throw Error('Original source waiting actor required');
 if(source.waiting.includes(id))return;
 source.waiting.push(id);actor.flags=(actor.flags|0x04000000)>>>0;common.position=[0,0,-100000];state.waitingUpdates.push(id);
}
export function nativeCarRemoveUnitWait(source,actor,id){
 waitingState(source);if(!signed(id)||id<0||!word(actor?.flags))throw Error('Original source waiting actor required');
 const index=source.waiting.indexOf(id);if(index<0)return;
 source.waiting.splice(index,1);actor.flags=(actor.flags&0xfbffffff)>>>0;
}

// Complete 00730b00 control, composed with actual curve construction, lane
// distance, blocking, enqueue and waiting bodies. Scene/style tables are the
// resolved unit's own tables, not the city's primary-road table.
export function nativeCarAttachUnitPath(state,connectionType,graph,id,source,actor,mode,prepare,providers){
 if(!signed(connectionType)||!signed(id)||id<0||!signed(mode)||mode<0||typeof prepare!=='boolean')throw Error('Original unit-path attachment arguments required');
 if(connectionType===-1)return false;
 if(!signed(state?.defaultConnectionType)||!word(state.identity30)||!Array.isArray(graph?.pathBindings)||!Array.isArray(graph.paths)||graph.paths.length>16384||!Array.isArray(source?.pathRows)||source.pathRows.length>16384)throw Error('Original unit-path graph and handler required');
 const candidates=type=>graph.pathBindings.filter(row=>{
  if(!signed(row?.connectionType)||!signed(row.entryPath)||!signed(row.exitPath))throw Error('Original unit-path binding required');return row.connectionType===type;
 });
 let matches=[];
 if(connectionType===state.defaultConnectionType&&state.identity30===0xcad37bd0){consumers(providers,['connectionTypeForKey']);const special=providers.connectionTypeForKey(0x664fd4bd);if(!signed(special))throw Error('Original special connection type required');matches=candidates(special);}
 if(!matches.length)matches=candidates(connectionType);
 if(!matches.length)return false;
 const selected=mode===1?matches[nativeVehicleRouteRandomInteger(state.roadRandom,matches.length)]:matches[0],path=mode===0?selected.entryPath:selected.exitPath;
 if(!Number.isInteger(path)||path<0||path>=graph.paths.length)throw Error('Original unit-path binding index required');
 while(source.pathRows.length<graph.paths.length)source.pathRows.push({queues:[[],[]],ownerType:-1});
 const pathRow=source.pathRows[path];if(!signed(pathRow?.ownerType))throw Error('Original unit-path owner required');
 if(prepare){
  if(![0,1].includes(mode))throw Error('Prepared unit attachment requires an original directional queue');
  consumers(providers,['resolveUnitScene','getActor','getCommon']);
  const scene=providers.resolveUnitScene(actor.sourceReference,actor.sourceDefinition48,actor.sourceInstance54);if(scene===null)return false;
  if(!Array.isArray(pathRow.queues)||pathRow.queues.length!==2||!Array.isArray(scene?.pathSamples)||!Array.isArray(state.roadStyles)||!Array.isArray(actor.laneBytes)||actor.laneBytes.length!==3||!actor.laneBytes.every(n=>Number.isInteger(n)&&n>=0&&n<=255)||!word(actor.flags)||!finite(actor.field16c)||!finite(actor.field170))throw Error('Original unit-path scene and prepared actor required');
  const samples=scene.pathSamples[path],node=scene.graph?.paths?.[path]?.nodeRecord,style=scene.graph?.pathBindings?.[node]?.connectionType;
  if(!Number.isInteger(node)||node<0||!Number.isInteger(style)||style<0||!signed(state.roadStyles[style]?.laneCount))throw Error('Original unit-path style binding required');
  const lane=Math.max(0,state.roadStyles[style].laneCount-1),parameter=nativeLaneParameterAt(samples,actor.field16c,mode).parameter;
  const queue=records(pathRow.queues[mode]),blocked=nativeCarFindUnitPathBlocker(queue,samples,id,lane,mode,1,parameter,providers),common=providers.getCommon(id);
  if(!signed(common?.queueIdentity))throw Error('Original unit-path common record required');
  actor.flags=(actor.flags|0x02000000)>>>0;
  if(blocked){nativeCarAddUnitWait(state,source,actor,common,id);actor.sourceWaitPath9c=short(path*2|mode);}
  else{
   actor.laneBias=f(.5);
   const t=mode===0?0:1,lateral=f(f(lane)+f(.5));
   const result=nativeVehicleQueueInsertion({records:queue,record:[bits(t),bits(t),bits(lateral),bits(lateral),id],flags:actor.flags,storedContext:actor.backupEntry60,displayContext:common.entryIndex,pathIndex:-1});
   if(result.inserted)queue.push(result.record);actor.flags=result.flags;
   common.queueIdentity=path*2|mode;nativeCarRemoveUnitWait(source,actor,id);actor.sourceWaitPath9c=-1;
  }
  actor.laneBytes[2]=lane&255;
 }
 if(pathRow.ownerType<0)pathRow.ownerType=connectionType;
 actor.connectionType1cc=short(connectionType);actor.curve=nativeGraphPathCurve(graph,path);
 return true;
}

// Complete 00840a20. Matching source metadata can forbid one direction;
// a failed custom path falls back immediately, without trying later rows.
export function nativeCarAttachUnitGeometry(state,kind,unit,id,sourceUnit,sinkIndex,mode,prepare,actor,providers){
 if(!signed(id)||id<0||!signed(sourceUnit)||!signed(sinkIndex)||!signed(mode)||mode<0||typeof prepare!=='boolean'||!word(kind?.value)||!actor)throw Error('Original unit geometry attachment arguments required');
 if(unit===null||sinkIndex<0)return false;
 consumers(providers,['unitReference','resolveUnitScene','sinkForIndex','connectionTypeForKey']);
 if(!word(unit?.definitionId)||!word(unit.instance2ac)||!(state?.sourceStates instanceof Map)||!signed(state.defaultConnectionType))throw Error('Original unit geometry/source registry required');
 actor.sourceDefinition48=unit.definitionId;
 const reference=providers.unitReference(sourceUnit);if(!Array.isArray(reference)||reference.length!==2||!reference.every(word))throw Error('Original unit lifetime reference required');
 actor.sourceReference=[...reference];actor.sourceInstance54=unit.instance2ac;
 const scene=providers.resolveUnitScene(actor.sourceReference,actor.sourceDefinition48,actor.sourceInstance54);if(scene===null)return false;
 if(!scene.graph)throw Error('Original resolved unit graph required');
 if(!state.sourceStates.has(sourceUnit))state.sourceStates.set(sourceUnit,providers.createUnitSourceState?providers.createUnitSourceState():{pathRows:[],waiting:[]});
 const source=state.sourceStates.get(sourceUnit),sink=providers.sinkForIndex(sinkIndex);if(!word(sink?.identity))throw Error('Original unit attachment sink required');
 if(providers.attachUnitPath!==undefined&&typeof providers.attachUnitPath!=='function')throw Error('Original unit-path attachment consumer required');
 const attach=connection=>{
  const result=providers.attachUnitPath?providers.attachUnitPath(connection,scene.graph,id,source,actor,mode,prepare):nativeCarAttachUnitPath(state,connection,scene.graph,id,source,actor,mode,prepare,providers);
  if(typeof result!=='boolean')throw Error('Original unit-path attachment result required');return result;
 };
 const sinks=keyArray(unit.properties,0x0cffe03d);
 if(sinks!==null){
  const types=keyArray(unit.properties,0x0cfec186);
  if(types!==null){
   const kinds=keyArray(unit.properties,0x0d1a7636)??[];
   for(let index=0;index<sinks.length;index++){
    if(sinks[index][0]!==sink.identity||sinks.length!==types.length||(kinds.length===sinks.length&&kinds[index][0]===(mode?0x8d31b469:0x01994745)))continue;
    const connection=providers.connectionTypeForKey(types[index][0]);if(!signed(connection))throw Error('Original source connection registry required');
    if(attach(connection)){
     if(kinds.length===sinks.length)kind.value=kinds[index][0];return true;
    }
    break;
   }
  }
 }
 return attach(state.defaultConnectionType);
}
