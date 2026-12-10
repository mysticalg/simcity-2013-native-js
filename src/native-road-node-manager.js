import {nativeGraphPointIsJunction,nativeRoadPointNeedsJunctionSnap} from './road-endpoint-projection.js';
import {nativeGraphConnectedPaths} from './graph-path-ring.js';
import {nativeRoadNodeGeometry,nativeRoadNodeTransport} from './native-road-node-geometry.js';
import {nativeRoadFamilyMask} from './road-connection-mask.js';
import {nativeRoadNodeClassification} from './native-road-node-classification.js';
import {roadNodeTurnAngle,roadDistanceHalfAngle} from './road-node-angle-runtime.js';
import {roadNodeDefaultAngle,roadNodeHalfAngle,roadNodeAnglePeriod} from './city-transport-runtime.js';
import {nativeInitializeTwoArmStopControls} from './road-node-stop-control.js';
import {nativeInitializeRoadNodeSignals} from './road-node-signals.js';

const word=value=>Number.isInteger(value)&&value>=0&&value<=0xffffffff;
function graphPoint(graph,node){
 if(!Array.isArray(graph?.pointSlots)||!Number.isInteger(node)||node<0||node>=graph.pointSlots.length||!word(graph.pointSlots[node]))
  throw Error('Actual original road point storage required');
}

//The narrow compatibility catalogue keeps unsupported property reads
//distinct from source absence and uses the city's persisted kind mapping.
export function nativeRoadNodeDefinitionProviders(registration,catalog){
 const identities=registration?.mapping?.identities;
 if(!Array.isArray(identities)||!identities.every(word)||catalog?.format!==1||
    catalog.namespace!=='40e1c400'||!catalog.fields?.includes('0ea241ea'))
  throw Error('Actual shared road identity mapping and recovered node properties required');
 const definitions=identities.map((identity,kind)=>{
  const resource=identity.toString(16).padStart(8,'0');
  if(!Object.hasOwn(catalog.definitions??{},resource)||Object.hasOwn(catalog.unresolved??{},resource))
   throw Error('Original logical road node property container required');
  const row=catalog.definitions[resource];
  const logical=registration.registry.get(kind),raw=logical.logicalProperties.get(0x0e76a7e2);
  const raw10=raw?.type===13?(raw.flags&0x30?raw.value?.[0]:raw.value):0;
  if(!Number.isFinite(raw10))throw Error('Original finalized node raw10 Float required');
  return {identity,width:logical.width,raw10:Math.fround(raw10),properties:{get(key){
   const field=key.toString(16).padStart(8,'0');
   if(!catalog.fields.includes(field))throw Error('Road node property has not been recovered');
   return row[field]??null;
  }}};
 });
 const registry={get(kind){
  if(!Number.isInteger(kind)||kind<0||kind>=definitions.length)throw Error('Registered road node property kind required');
  return definitions[kind];
 }};
 const configuration=catalog.configuration;
 return {getDefinitions:()=>registry,excludedKinds:()=>nativeRoadFamilyMask(registration.registry,0xba60c5c9),getNodeClassificationConfiguration(){
  if(configuration?.container!=='00b1b104:40e0c800:622b9cd7'||!Array.isArray(configuration.fields))throw Error('Original shared node rule configuration required');
  return {get(key){const field=key.toString(16).padStart(8,'0');if(!configuration.fields.includes(field))throw Error('Node configuration property has not been recovered');return configuration.properties[field]??null;}};
 }};
}

//006d1280's fresh-manager node admission. The source first checks the graph
//ring predicate0060a220, then0084a2d0 for exactly two arms. Configured kind
//exclusions are read only on that two-arm branch after geometric rejection.
export function nativeRoadManagerNodeDecision(graph,node,providers){
 graphPoint(graph,node);
 if((graph.pointSlots[node]&1)||!nativeGraphPointIsJunction(graph,node))return 'remove';
 const incident=nativeGraphConnectedPaths(graph,node,4);
 if(incident.count>4)return 'skip';
 if(incident.count===2){
  if(!nativeRoadPointNeedsJunctionSnap(graph,node,providers))return 'remove';
  if(typeof providers?.excludedKinds!=='function')throw Error('Original ba60c5c9 manager exclusion-mask owner required');
  const mask=providers.excludedKinds();
  if(!Array.isArray(mask)||mask.length!==8||!mask.every(word))throw Error('Original manager eight-word exclusion mask required');
  for(const encoded of incident.encoded){
   const metadata=graph.paths[encoded>>>1]?.nodeRecord,kind=graph.nodeKinds?.[metadata];
   if(!word(kind))throw Error('Original manager path kind required');
   if(kind<256&&(mask[kind>>>5]&(1<<(kind&31))))return 'skip';
  }
 }
 return 'create';
}

//An actual fresh manager can establish absence on an isolated road or on
//compatible straight two-arm continuations. Nodes requiring source boundary
//construction remain explicit until006ce5e0 is integrated.
export function nativeBuildSimpleRoadNodeManager(graph,providers){
 if(!Array.isArray(graph?.pointSlots))throw Error('Actual city road graph required');
 for(let node=0;node<graph.pointSlots.length;node++){
  if(nativeRoadManagerNodeDecision(graph,node,providers)==='create')
   throw Error('Original manager node boundary construction required at point '+node);
 }
 return {graph,nodes:new Map()};
}

//00748e90 copies pedestrian handlerE7565405's actual32-byte style rows into
//006ccce0.00841474 loads definition[0], the LOGICAL property pointer,
//beforeC2D400. These dimensions are independent of both visual node fields
//and the car handler's separate lane widths.
export function nativeRoadNodeProfiles(registration,catalog){
 const identities=registration?.mapping?.identities;
 if(!Array.isArray(identities)||catalog?.format!==1||catalog.profileNamespace!=='40e0c400'||!['0bd81a2d','0bd81a2f','0bd81a31'].every(key=>catalog.fields?.includes(key)))throw Error('Actual shared road mapping and original logical transport profiles required');
 return identities.map(identity=>{
  const entry=catalog.profiles?.[identity.toString(16).padStart(8,'0')],handlers=entry?.['0bd81a2d'];
  if(handlers===undefined||handlers.type!==32||!(handlers.flags&0x10)||!Array.isArray(handlers.value))return null;
  const at=handlers.value.findIndex(key=>key[0]===0xe7565405);if(at===-1)return null;
  const dimensions=['0bd81a2f','0bd81a31'].map(key=>entry[key]);
  //Absent overlay columns would retain the separately configured default
  //profile. That default must be supplied before such a kind is supported.
  if(dimensions.some(row=>row?.type!==13||!(row.flags&0x10)||!Array.isArray(row.value)||row.value.length!==handlers.value.length))return null;
  const[width,offset]=dimensions.map(row=>row.value[at]);if(![width,offset].every(Number.isFinite))throw Error('Original pedestrian node dimensions required');
  return {width:Math.fround(width),offset:Math.fround(offset)};
 });
}

//Fresh006d1280 manager refresh, including006d1150→006ce5e0 construction.
//Graphics/resource lifetime is separate; nodes retain genuine boundary records
//and public lane readers require this same unchanged graph owner.
export function nativeBuildRoadNodeManager(graph,providers,configuration){
 if(!Array.isArray(graph?.pointSlots)||typeof configuration?.definitions?.get!=='function'||!Array.isArray(configuration.profiles))throw Error('Actual city graph and registered original node configuration required');
 const nodes=new Map(),nodeConnections=new Map(),transport=nativeRoadNodeTransport(graph);
 for(let node=0;node<graph.pointSlots.length;node++)if(nativeRoadManagerNodeDecision(graph,node,providers)==='create'){
  const record=nativeRoadNodeGeometry(graph,node,{...configuration,transport});
  const rules=configuration.nodeClassificationConfiguration??providers.getNodeClassificationConfiguration?.();
  if(typeof rules?.get!=='function')throw Error('Original node routing classification owner required');
  const classification=nativeRoadNodeClassification(record,configuration.definitions,rules,{anglePi:roadDistanceHalfAngle});
  Object.assign(record,classification);if(record.records.length===2)nativeInitializeTwoArmStopControls(record);nativeInitializeRoadNodeSignals(record,configuration.definitions,rules);nodes.set(node,record);
  nodeConnections.set(node,record.records.map((row,index)=>({encodedPath:row.encoded,kind:classification.connectionKinds[index]})));
 }
 if(configuration.leftHandTraffic!==undefined&&typeof configuration.leftHandTraffic!=='boolean')throw Error('Original traffic handedness byte required');
 return {graph,nodes,nodeConnections,definitions:configuration.definitions,graphChangeCount:graph.changeCount,
  angleConstants:{field4c:roadNodeTurnAngle,field50:roadNodeDefaultAngle,field54:roadNodeHalfAngle,field58:roadNodeAnglePeriod,multiplier:.5},
  ...(configuration.leftHandTraffic===undefined?{}:{leftHandTraffic:configuration.leftHandTraffic})};
}
