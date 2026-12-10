import{nativeGraphNextAuthoredPath}from'./graph-path-ring.js';
import{nativeInitializePedestrianSinkFlag}from'./pedestrian-admission.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-1&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
function required(p,names){if(!p||names.some(key=>typeof p[key]!=='function'))throw Error('Original pedestrian boundary owners required: '+names.filter(key=>typeof p?.[key]!=='function').join(','));}
function predicate(value){if(typeof value!=='boolean')throw Error('Original pedestrian boundary Boolean required');return value;}
//Complete739d50: a parameter crossing is insufficient while the exact
//authored graph has a single same-metadata continuation at that endpoint.
export function nativePedestrianAtPrivateEnd(actor,record,path,direction,graph){
 if(!word(actor?.flags)||!finite(record?.nextParameter)||!signed(path)||path<0||![0,1].includes(direction))throw Error('Original pedestrian endpoint fields required');
 if(direction?record.nextParameter>0:record.nextParameter<1)return false;if(graph===null)return false;return nativeGraphNextAuthoredPath(graph,path,direction^1)<0;
}
//Shared83c710. Fallback83c570 runs before old private-queue removal+104;
//failed fallback leaves that removal untouched. No accepted-road substitute.
export function nativeReleasePedestrianPrivateSource(common,id,providers){
 if(!signed(common?.queueIdentity)||!signed(id)||id<0)throw Error('Original private pedestrian release identity required');required(providers,['fallbackAdmission','removePrivateQueue']);const previous=common.queueIdentity;if(!predicate(providers.fallbackAdmission(id,false)))return false;return providers.removePrivateQueue(id,previous);
}
//Complete745490 boundary control using the actual739d50 graph predicate.
//Destination admission/transfer belongs to the shared core; this function
//never creates an inventory, sink, target or successful arrival by default.
export function nativePedestrianPrivateBoundary(common,actor,record,path,direction,providers){
 if(!word(actor?.flags)||!signed(actor.target44)||!signed(record?.agentId)||!signed(path)||path<0||![0,1].includes(direction))throw Error('Original private pedestrian boundary state required');required(providers,['graphForActor']);
 if(direction?record.nextParameter>0:record.nextParameter<1)return false;
 if(!nativePedestrianAtPrivateEnd(actor,record,path,direction,providers.graphForActor(actor)))return false;
 const id=record.agentId;
 if(direction===1){required(providers,['releaseToPublic']);providers.releaseToPublic(id);actor.flags=(actor.flags&0xfaffffff)>>>0;actor.field158=-1;actor.field154=0;record.agentId=-1;return true;}
 required(providers,['hasTargetBinding','destinationIsActive','destinationForIndex']);const target=actor.target44;
 let fallback=!predicate(providers.hasTargetBinding(target));if(!fallback){fallback=!predicate(providers.destinationIsActive(target));if(!fallback){const destination=providers.destinationForIndex(target);if(!signed(destination?.countC))throw Error('Original destination record capacity required');fallback=destination.countC===0;}}
 if(fallback){
  if(!signed(common?.sinkIndex)||!Array.isArray(common.candidates)||!common.candidates.every(n=>signed(n)&&n>=0))throw Error('Original pedestrian sink candidates required');required(providers,['contextForSink']);common.sinkIndex=-1;
  for(const candidate of common.candidates){const context=providers.contextForSink(candidate,true);if(!signed(context?.capacity30))throw Error('Original candidate context capacity required');if(context.capacity30>0){common.sinkIndex=candidate;nativeInitializePedestrianSinkFlag(actor,candidate,providers);break;}}
  actor.flags=((actor.flags&0xfeffffff)|0x4000000)>>>0;if(actor.flags&0x60000000){if(!finite(actor.velocity78)||!finite(actor.velocity7c))throw Error('Original reversing pedestrian velocity required');actor.velocity78=f(-actor.velocity78);actor.velocity7c=f(-actor.velocity7c);}return false;
 }
 const destination=providers.destinationForIndex(target);if(!word(destination?.word4)||!word(destination.word8))throw Error('Original destination reference words required');required(providers,['canAcceptTransaction','acceptTransaction','removePendingId']);
 if(!predicate(providers.canAcceptTransaction(id,destination.word4,destination.word8)))return false;providers.acceptTransaction(id,destination.word4,destination.word8);record.agentId=-1;
 if(!signed(actor.field150))throw Error('Original pedestrian target membership index required');if(actor.field150>=0){required(providers,['removeTargetMembership']);providers.removeTargetMembership(id);}providers.removePendingId(id);actor.queueIndex6c=-1;return true;
}

