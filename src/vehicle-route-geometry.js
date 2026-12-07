import {nativeGraphConnectedPaths} from './graph-path-ring.js';
const f=Math.fround,signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
function paths(previous,next){if(!signed(previous)||!signed(next))throw Error('Original route path identities required');}
function nodeFor(state,node){if(!signed(node)||!(state?.nodes instanceof Map))throw Error('Original route node registry required');if(!state.nodes.has(node))return null;const record=state.nodes.get(node);if(!record||typeof record!=='object')throw Error('Original registered route node record required');return record;}
function curves(state){if(!(state?.specialPaths instanceof Map))throw Error('Original special-path registry required');return state.specialPaths;}

// Complete 006c5700. The angles live alongside the node's 0x5c-byte path
// records, not in its transition-pair table. The four .data angle constants
// are explicit until their installed runtime values have been established.
export function nativeVehicleClassifyNodeTurn(state,node,previous,next){
 paths(previous,next);if(previous===next)return 8;
 const c=state?.angleConstants;if(!c||!['field4c','field50','field54','field58','multiplier'].every(key=>finite(c[key]))||typeof state.leftHandTraffic!=='boolean'||!Array.isArray(node?.paths)||node.paths.length>16)throw Error('Original node angles, constants and traffic side required');
 let from=0,to=0;
 for(const row of node.paths){if(!signed(row?.encoded)||!finite(row.angle))throw Error('Original node path/angle record required');const path=row.encoded>>1;if(path===previous)from=f(row.angle);else if(path===next)to=f(row.angle);}
 const a=f(c.field4c),b=f(c.field50),d=f(c.field54),period=f(c.field58),margin=f(a*f(c.multiplier));let difference=f(to-from);if(difference<0)difference=f(period+difference);
 if(difference<=margin)return 4;
 if(difference<=f(a+margin))return state.leftHandTraffic?0:7;
 if(difference<=f(b+margin))return state.leftHandTraffic?1:6;
 if(difference<=f(f(b+a)+margin))return state.leftHandTraffic?2:5;
 if(difference<=f(d+margin))return 4;
 if(difference<=f(f(d+a)+margin))return state.leftHandTraffic?5:2;
 if(difference<=f(f(d+b)+margin))return state.leftHandTraffic?6:1;
 if(difference<=f(period-margin))return state.leftHandTraffic?7:0;
 return 3;
}

// Complete 006c7940: a terminal retry is class 9; absent node metadata is
// either the native same-path class 8 or ordinary continuation class 3.
export function nativeVehicleClassifyPath(state,node,previous,next){
 paths(previous,next);if(next===-1)return 9;
 const record=nodeFor(state,node);return record===null?(previous===next?8:3):nativeVehicleClassifyNodeTurn(state,record,previous,next);
}

// Complete 006cb190. Presence in this registry, not geometric curvature,
// determines whether the cache retries its same-path selection.
export function nativeVehicleRequiresCurveTransition(state,path){if(!signed(path))throw Error('Original special path identity required');return curves(state).has(path);}

// Complete 006c5a10, including actual incident-path traversal and the two
// explicitly registered through-pairs. Counts greater than four are clamped
// after traversal, as in the original local four-word output buffer.
export function nativeVehicleNodeTransitionByte(state,node,previous,next){
 paths(previous,next);if(!signed(node?.graphNode))throw Error('Original transition graph node required');
 const count=Math.min(4,nativeGraphConnectedPaths(state.graph,node.graphNode,4).count);
 if(previous===next)return count===1?1:2;
 if(count===2)return 1;
 if(!Array.isArray(node.throughPairs)||node.throughPairs.length!==2)throw Error('Original node through-pair table required');
 for(const pair of node.throughPairs){if(!Array.isArray(pair)||pair.length!==2||!pair.every(signed))throw Error('Original node through-pair identities required');if((pair[0]===previous&&pair[1]===next)||(pair[0]===next&&pair[1]===previous))return 1;}
 const turn=nativeVehicleClassifyNodeTurn(state,node,previous,next);
 return [0,1,2,8].includes(turn)?2:[3,4].includes(turn)?1:[5,6,7].includes(turn)?3:0;
}

// Complete 006cbe20 with 006cbd90's existing-key resolution. The native
// 006cbb50 accessor returns the scalar stored at map-node +4; it cannot insert
// here because both callers first establish key presence.
export function nativeVehicleTransitionByte(state,node,previous,next){
 paths(previous,next);const special=curves(state);
 if(!special.has(previous)){const record=nodeFor(state,node);return record===null?Number(previous===next):nativeVehicleNodeTransitionByte(state,record,previous,next);}
 if(!special.has(next))return Number(previous===next);
 const first=special.get(previous),second=special.get(next);if(!word(first)||!word(second)||!Array.isArray(state.transitions))throw Error('Original special-path transition records required');
 for(const row of state.transitions){if(!word(row?.first)||!word(row.second)||!word(row.kind))throw Error('Original special transition identity required');if(row.first===first&&row.second===second)return row.kind===0xe816f049?3:row.kind===0x003eb432?2:1;}
 return 0;
}

export function nativeVehicleRouteGeometryProviders(state){
 return {classifyPath:(node,previous,next)=>nativeVehicleClassifyPath(state,node,previous,next),requiresCurveTransition:path=>nativeVehicleRequiresCurveTransition(state,path),transitionByte:(node,previous,next)=>nativeVehicleTransitionByte(state,node,previous,next)};
}
