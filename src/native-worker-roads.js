import {nativeGraphConstruct,nativeGraphPathCurve} from './graph-construction.js';
import {nativeGraphAddPoints} from './graph-point-creation.js';
import {nativeGraphAddPolyline} from './graph-polyline-creation.js';
import {nativeLaneCurveSamples} from './lane-distance.js';
import {nativeZoningSegmentIntersection} from './zoning-intersection.js';
import {NativeRoadDefinitionRegistry,nativeRoadDefinitionPropertyContainer,nativeBuildRoadFamilyMembership} from './road-definition-registry.js';
import {nativeRoutePathPropertyProviders} from './route-context-inputs.js';
import {nativeGraphNearestCurve} from './graph-nearest-curve.js';
import {nativeRoadDefinitionWidth} from './road-definition-record.js';
import {nativeCarHandlerRoadDefaults} from './car-lane-intervals.js';
import {nativeCarNodeLaneIntervals} from './car-node-lane-intervals.js';
import {nativeCarJunctionCrossingMasks} from './car-junction-crossing-masks.js';
const f=Math.fround,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const hex=n=>n.toString(16).padStart(8,'0');
const identity=key=>parseInt(key.split(':').at(-1),16);
const pointKey=p=>p.map(n=>Object.is(n,-0)?0:n).join(':');

// Browser-owned ordinal renaming. Source identities are preserved and every
// kind/mask/property lookup uses this one versioned map. These are deliberately
// NOT claimed to be the original resource service's process-local ordinals.
export function nativeWorkerRoadRegistry(source,pathProperties,saved=null){
 if(source?.format!==1||source.namespace!=='40e0c400'||!source.definitions||!pathProperties?.definitions)throw Error('Recovered original road/path definitions required');
 const keys=Object.keys(source.definitions).sort((a,b)=>identity(a)-identity(b));
 if(keys.length>256||new Set(keys.map(identity)).size!==keys.length||keys.some(key=>source.unresolved?.[key]||!Object.hasOwn(pathProperties.definitions,hex(identity(key)))))throw Error('Complete unique original road identities within native mask range required');
 const mapping={format:1,scheme:'unsigned-resource-identity-v1',identities:keys.map(identity)};
 if(saved!==null&&(saved.format!==mapping.format||saved.scheme!==mapping.scheme||!Array.isArray(saved.identities)||saved.identities.length!==mapping.identities.length||saved.identities.some((n,i)=>n!==mapping.identities[i])))throw Error('Saved native road identity mapping differs');
 const byIdentity=new Map(mapping.identities.map((key,index)=>[key,index]));
 const registry=new NativeRoadDefinitionRegistry({definitions:keys.map(key=>{const logicalProperties=nativeRoadDefinitionPropertyContainer(source,key);return {logicalProperties,width:nativeRoadDefinitionWidth(logicalProperties)};}),definitionIndex:mapping.identities.map((key,index)=>[key,index])});
 nativeBuildRoadFamilyMembership(registry,()=>null);
 const definitions=nativeRoutePathPropertyProviders(pathProperties,mapping.identities.map(hex));
 return {mapping,registry,byIdentity,definitions,kindFor(resource){if(!word(resource)||!byIdentity.has(resource))throw Error('Unregistered original road identity');return byIdentity.get(resource);}};
}

// Bind the already recovered authored-private-path lane declarations through
// the SAME identity map as public profiles. Missing handler rows remain unknown;
// choosing the first row would turn drone/car/walker lanes into one another.
export function nativeWorkerUnitPathStyles(registration,source,styles,handler=0x54abdf8c){
 if(source?.format!==1||!source.pathDefinitions||!Array.isArray(styles)||styles.length!==registration?.mapping?.identities?.length||!word(handler))throw Error('Original authored path declarations and shared style registry required');
 for(const[identity,definition]of Object.entries(source.pathDefinitions)){
  const fields=definition.properties,rows=['0bd81a2d','0bd81a2e','0bd81a2f','0bd81a30','0bd81a31'].map(key=>fields?.[key]);
  if(rows[0]==null)continue;
  if(rows[0].type!==32||!(rows[0].flags&0x10)||!Array.isArray(rows[0].value))throw Error('Original private handler Key array required');
  const keys=rows[0].value;if(keys.some(key=>!Array.isArray(key)||key.length!==3||!key.every(word)))throw Error('Original private handler Keys required');
  const at=keys.findIndex(key=>key[0]===handler);if(at<0)continue;
  if(rows.some((row,i)=>!row||row.type!==[32,9,13,13,13][i]||!(row.flags&0x10)||!Array.isArray(row.value))||rows.some(row=>row.value.length!==rows[0].value.length))throw Error('Aligned original private handler lane declarations required');
  const laneCount=rows[1].value[at],width=rows[2].value[at],variation=rows[3].value[at],offset=rows[4].value[at];if(!Number.isInteger(laneCount)||laneCount<0||![width,variation,offset].every(finite))throw Error('Original private handler lane values required');
  const kind=registration.kindFor(parseInt(identity,16)),value={laneCount,width:f(width),variation:f(variation),offset:f(offset)},old=styles[kind];
  if(old!==null&&Object.keys(value).some(key=>old[key]!==value[key]))throw Error('Public/private source handler styles disagree');styles[kind]=value;
 }
 return styles;
}

// City segments retain their real source road and definition identities. All
// intersections below come from the recovered Float intersection routine.
// No endpoint-distance snap, generated ring or shortest-route substitute is
// introduced. The spatial buckets only bound pair enumeration.
export function nativeWorkerRoadGraph(segments,registration,traffic,height,handler=0x54abdf8c){
 if(!Array.isArray(segments)||segments.length>5000||typeof height!=='function'||!registration?.byIdentity||traffic?.format!==1||!word(handler))throw Error('Actual bounded city roads, registered identities, handler and terrain required');
 const seen=new Set(),roads=segments.map(road=>{
  if(!Number.isInteger(road?.id)||road.id<0||seen.has(road.id)||!word(road.sourceEntry)||![road.a?.x,road.a?.y,road.b?.x,road.b?.y].every(finite))throw Error('Actual unique city road geometry/identity required');seen.add(road.id);
  const path=traffic.paths?.[hex(road.sourceEntry)],style=path?.rows?.find(row=>row.handler===handler);
  if(!style||!Number.isInteger(style.lanesPerDirection)||style.lanesPerDirection<1||![style.width,style.offset,style.unknown_0bd81a30].every(finite))throw Error('Original handler lane metadata unavailable for city road');
  registration.kindFor(road.sourceEntry);
  const a=[f(road.a.x),f(road.a.y)],b=[f(road.b.x),f(road.b.y)];if(a[0]===b[0]&&a[1]===b[1])throw Error('Degenerate native Float city road');
  return {road,a,b,style,cuts:[{t:0,p:a},{t:1,p:b}]};
 });
 const buckets=new Map(),pairs=new Set();
 const cut=(road,p)=>{const dx=road.b[0]-road.a[0],dy=road.b[1]-road.a[1],t=((p[0]-road.a[0])*dx+(p[1]-road.a[1])*dy)/(dx*dx+dy*dy);road.cuts.push({t:Math.max(0,Math.min(1,t)),p:p.map(f)});};
 for(let i=0;i<roads.length;i++){
  const road=roads[i],x0=Math.floor(Math.min(road.a[0],road.b[0])/128),x1=Math.floor(Math.max(road.a[0],road.b[0])/128),y0=Math.floor(Math.min(road.a[1],road.b[1])/128),y1=Math.floor(Math.max(road.a[1],road.b[1])/128);
  if((x1-x0+1)*(y1-y0+1)>100000)throw Error('City road bounds exceed browser guard');
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){
   const key=x+':'+y,bucket=buckets.get(key)??[];
   for(const j of bucket){const pair=j+':'+i;if(pairs.has(pair))continue;pairs.add(pair);const other=roads[j],hit=nativeZoningSegmentIntersection([road.a,road.b,other.a,other.b]);for(const p of[hit.first,hit.second])if(p){cut(road,p);cut(other,p);}}
   bucket.push(i);buckets.set(key,bucket);
  }
 }
 const graph=nativeGraphConstruct(),points=new Map(),pathSources=[],styles=Array(registration.mapping.identities.length).fill(null),profiles=[],primary=[];
 const point=p=>{const z=f(height(p[0],p[1]));if(!finite(z))throw Error('Finite actual road terrain height required');const position=[...p,z],key=pointKey(position);if(!points.has(key))points.set(key,nativeGraphAddPoints(graph,[position])[0]);return points.get(key);};
 const duplicate=new Set();
 for(const row of roads){
  const unique=new Map();for(const c of row.cuts)unique.set(pointKey(c.p),c);const cuts=[...unique.values()].sort((a,b)=>a.t-b.t);
  const kind=registration.kindFor(row.road.sourceEntry),style=kind;
  if(styles[style]===null)styles[style]={laneCount:row.style.lanesPerDirection,width:f(row.style.width),offset:f(row.style.offset),variation:f(row.style.unknown_0bd81a30)};
  for(let index=1;index<cuts.length;index++){
   const first=point(cuts[index-1].p),second=point(cuts[index].p);if(first===second)continue;
   const pair=[first,second].sort((a,b)=>a-b).join(':');if(duplicate.has(pair))throw Error('Overlapping city road paths require explicit native merge ownership');duplicate.add(pair);
   const created=nativeGraphAddPolyline(graph,kind,[first,second]);
   for(const path of created.paths){pathSources[path]={roadId:row.road.id,sourceEntry:row.road.sourceEntry,t0:cuts[index-1].t,t1:cuts[index].t};profiles[path]={styleIndex:style};primary[path]={samples:nativeLaneCurveSamples(nativeGraphPathCurve(graph,path)),queues:[[],[]]};}
  }
 }
 //00736080 indexes the secondary64-byte row by the same public path
 //ordinal, even when both secondary queues and pending vectors are empty.
 const secondary=primary.map(()=>({queues:[[],[]],pendingPaths:[[],[]]}));
 return {graph,pathSources,primary,secondary,styles,profiles,
  // Full-lane intervals are NOT asserted to be a recovered road-interval
  // owner. The actual owner must supply intervals before public motion.
  nearest(position,radius,mask){return nativeGraphNearestCurve(graph,position,radius,mask);},
  maskForTransport(transport){if(!transport?.pathFilterKnown)throw Error('Original transport filter coverage required');const mask=Array(8).fill(0);for(const[resource,kind]of registration.byIdentity){const source=traffic.paths?.[hex(resource)];if(source&&(transport.pathFilter===null||source.filters?.includes(transport.pathFilter))&&(source.rows?.find(row=>row.handler===transport.handler)?.lanesPerDirection??0)>0)mask[kind>>>5]=(mask[kind>>>5]|1<<(kind&31))>>>0;}return mask;},
  registration:registration.mapping,
  coverage:{handler,intersection:'nativeZoningSegmentIntersection',pointCreation:'006113f0',polylineCreation:'00613560 ->00612ac0',nativeProcessOrdinals:false,junctionRecords:false,laneIntervalOwner:false,pathWeightOwner:false}
 };
}

// Bind the graph's actual curves and registered lane declarations to the
// public frame view. Protected vectors and the raw handler threshold are
// runtime inputs. An actual node-manager owner can supply the source's
// no-record interval branch. Route weights retain their separate owner.
export function nativeWorkerRoadMovement(world,configuration){
 const vector=value=>Array.isArray(value)&&value.length===3&&value.every(finite);
 if(!world?.graph||!Array.isArray(world.primary)||!Array.isArray(world.secondary)||
    world.primary.length!==world.secondary.length||!Array.isArray(world.styles)||
    !Array.isArray(world.profiles)||world.profiles.length!==world.primary.length||
    !word(configuration?.handlerIdentity)||configuration.handlerIdentity!==world.coverage?.handler||
    typeof configuration.leftHandTraffic!=='boolean'||!finite(configuration.stoppedTimeLimit)||
    !vector(configuration.orientationReference)||!vector(configuration.verticalFallback))
  throw Error('Actual worker road graph and explicit original pose configuration required');
 const poses=world.primary.map((road,path)=>{
  const style=world.styles[world.profiles[path]?.styleIndex];
  if(!style||![style.width,style.offset].every(finite))throw Error('Registered original road lane geometry required');
  const controls=nativeGraphPathCurve(world.graph,path);
  if(!Array.isArray(controls)||controls.length!==4||!controls.every(vector))throw Error('Actual original public road cubic required');
  return {
   controls,
   laneWidth:f(style.width),
   laneOffset:f(style.offset),
   handlerIdentity:configuration.handlerIdentity,
   leftHandTraffic:configuration.leftHandTraffic,
   stoppedTimeLimit:f(configuration.stoppedTimeLimit),
   orientationReference:configuration.orientationReference.map(f),
   verticalFallback:configuration.verticalFallback.map(f),
  };
 });
 const laneIntervals=configuration.routeGeometry===undefined?null:
  world.primary.map((road,path)=>({...nativeCarNodeLaneIntervals(world.graph,path,configuration.routeGeometry,{style:world.styles[world.profiles[path].styleIndex]}),crossingMasks:nativeCarJunctionCrossingMasks(world.graph,path,configuration.routeGeometry,configuration.leftHandTraffic)}));
 const defaults=nativeCarHandlerRoadDefaults(configuration.handlerIdentity);
 for(let path=0;path<poses.length;path++)world.primary[path].pose=poses[path];
 return {
  roadGraph:world.graph,
  primary:world.primary,
  secondary:world.secondary,
  roadStyles:world.styles,
  pathProfiles:world.profiles,
  identity30:configuration.handlerIdentity,
  leftHandTraffic:configuration.leftHandTraffic,
  distance2a4:defaults.distance2a4,
  ...(configuration.routeGeometry?.nodeConnections instanceof Map?{nodeConnections:configuration.routeGeometry.nodeConnections}:{}),
  ...(laneIntervals===null?{}:{laneIntervals}),
 };
}
