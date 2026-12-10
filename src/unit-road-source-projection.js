import {nativeGraphNearestCurve} from './graph-nearest-curve.js';
import {unitSourceProjectionDistanceSquaredThreshold} from './worker-anchor-runtime.js';

const f=Math.fround,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const vector=p=>Array.isArray(p)&&p.length===3&&p.every(finite);

// Complete0089E100. This is the source Unit attachment used by agent tests,
// including its original position/path-generation cache and two query order.
// The actual first anchor has its own007AF070 owner; it is never replaced
// with the Unit centre merely because the centre happens to reach a road.
export function nativeAttachUnitRoadSource(context,unit,providers){
 if(!context?.graph||!Array.isArray(context.graph.pathSlots)||
    !(context.sourceUnitCache instanceof Map)||!Array.isArray(context.allowedKinds)||
    context.allowedKinds.length!==8||!context.allowedKinds.every(word)||
    !finite(context.targetRadius84)||context.targetRadius84<0||!vector(unit?.frame?.position)||
    typeof providers?.unitReference!=='function'||typeof providers.sourceAnchor!=='function')
  throw Error('Actual original source Unit, route graph, cache, anchor and lifetime owners required');
 const reference=providers.unitReference(unit);
 if(!Array.isArray(reference)||reference.length!==2||!reference.every(word))throw Error('Original source Unit two-word cache identity required');
 const key=reference.join(':'),position=unit.frame.position.map(f),cache=context.sourceUnitCache,old=cache.get(key);
 if(old!==undefined){
  if(!vector(old.position)||!Number.isInteger(old.path)||!word(old.generation)||!finite(old.parameter))throw Error('Original Unit source projection cache record required');
  const delta=position.map((n,i)=>f(n-f(old.position[i])));
  const squared=f(f(f(delta[2]*delta[2])+f(delta[1]*delta[1]))+f(delta[0]*delta[0]));
  if(squared<unitSourceProjectionDistanceSquaredThreshold&&old.path>=0&&old.path<context.graph.pathSlots.length&&context.graph.pathSlots[old.path]===old.generation)
   return{path:old.path,parameter:old.parameter};
  cache.delete(key);
 }
 const anchor=providers.sourceAnchor(unit);
 if(!vector(anchor))throw Error('Original007AF070 source anchor required');
 if(!context.allowedKinds.some(word=>word!==0))return null;
 const nearest=providers.nearestCurve??((point,radius,mask)=>nativeGraphNearestCurve(context.graph,point,radius,mask,{indexFlag:1}));
 if(typeof nearest!=='function')throw Error('Original source curve-query owner required');
 const hit=nearest(anchor,context.targetRadius84,context.allowedKinds)??nearest(position,context.targetRadius84,context.allowedKinds);
 if(hit===null)return null;
 const path=hit.segmentIndex,parameter=f(hit.parameter),generation=context.graph.pathSlots[path];
 if(!Number.isInteger(path)||path<0||path>=context.graph.pathSlots.length||!word(generation)||generation&1||!finite(parameter))throw Error('Actual current original source projection path required');
 cache.set(key,{position,path,generation,parameter});
 return{path,parameter};
}
