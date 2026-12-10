import{pedestrianLateralWidthSpan}from'./pedestrian-runtime.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b);
//Complete73f9e0. Private path+20 is the same canonical slot already named
//ownerType by the original shared unit-path attachment adapter. The source
//reference map and unit/scene lookup remain actual lifetime-aware services.
export function nativePedestrianPathStyleIndex(state,actor,path,providers){
 if(!Number.isInteger(actor?.flags)||actor.flags<0||actor.flags>0xffffffff||!signed(path)||!Array.isArray(state?.publicProfiles))throw Error('Original pedestrian public/private path style state required');
 if(!(actor.flags&0x5000000)){
  if(path<0||path>=state.publicProfiles.length)return -1;
  const kind=state.publicProfiles[path]?.styleIndex;if(!signed(kind))throw Error('Original pedestrian public style index required');return kind;
 }
 if(!providers||['sourceForReference','unitForReference','resolveUnitSceneForUnit'].some(key=>typeof providers[key]!=='function')||!Array.isArray(actor.sourceReference)||actor.sourceReference.length!==2||!actor.sourceReference.every(n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff))throw Error('Original pedestrian private source-reference services required');
 const source=providers.sourceForReference(actor.sourceReference);if(source===null||path<0)return -1;
 if(!Array.isArray(source?.pathRows))throw Error('Original pedestrian private path rows required');if(path>=source.pathRows.length)return -1;
 const row=source.pathRows[path];if(!signed(row?.ownerType))throw Error('Original pedestrian cached private style slot required');if(row.ownerType!==-1)return row.ownerType;
 const unit=providers.unitForReference(actor.sourceReference);if(unit===null)return -1;
 if(!Number.isInteger(unit?.definitionId)||unit.definitionId<0||unit.definitionId>0xffffffff||!signed(actor.sourceInstance54))throw Error('Original pedestrian source unit definition/instance required');
 const scene=providers.resolveUnitSceneForUnit(unit,unit.definitionId,actor.sourceInstance54);if(scene===null)return -1;
 const graph=scene?.graph;if(!Array.isArray(graph?.paths)||!Array.isArray(graph.nodeKinds))throw Error('Original pedestrian authored private graph required');if(path>=graph.paths.length)return -1;
 const metadata=graph.paths[path]?.nodeRecord;if(!signed(metadata))throw Error('Original pedestrian private path metadata index required');if(metadata<0||metadata>=graph.nodeKinds.length)return -1;
 const kind=graph.nodeKinds[metadata];if(!signed(kind))throw Error('Original pedestrian private connection kind required');row.ownerType=kind;return kind;
}
function baseWidth(styles,kind){
 if(!Array.isArray(styles)||!signed(kind))throw Error('Original pedestrian style table/index required');
 const style=styles[kind];if(kind<0||kind>=styles.length)return 3;
 if(!finite(style?.width))throw Error('Original pedestrian style width required');return f(style.width)>0?Math.max(1,f(style.width)):3;
}
//Complete73ac30. A nonzero authored offset wins. Zero offsets use actual
//definition+0c width via the registered core definition interface.
export function nativePedestrianBasePathOffset(state,kind){
 const width=baseWidth(state?.styles,kind),style=state.styles[kind];
 if(kind>=0&&kind<state.styles.length){if(!finite(style?.offset))throw Error('Original pedestrian style offset required');if(f(style.offset)!==0)return f(style.offset);}
 if(typeof state.definitionCount!=='function'||typeof state.definitionForKind!=='function')throw Error('Original pedestrian road-definition registry required');
 const count=state.definitionCount();if(!Number.isInteger(count)||count<0||count>100000)throw Error('Original pedestrian definition count required');
 if(kind>=0&&kind<count){const definition=state.definitionForKind(kind);if(!finite(definition?.width))throw Error('Original finalized road definition width required');return sub(mul(definition.width,.5),width);}
 return sub(12,width); //current cfd2bc=12, not an absent registry substitution
}
//Complete73fb50, including mode2's x87 sum followed by a Float store.
export function nativePedestrianPathWidth(state,actor,kind,span=pedestrianLateralWidthSpan){
 if(!signed(actor?.field130)||!Number.isInteger(actor.flags)||actor.flags<0||actor.flags>0xffffffff||!Array.isArray(span)||span.length!==2||!span.every(finite))throw Error('Original pedestrian path mode/flags and lateral span required');
 let width=baseWidth(state?.styles,kind);
 if(actor.field130===2)width=f(nativePedestrianBasePathOffset(state,kind)+f(span[1])+width);
 else if(actor.field130===1||actor.field130===3||!(actor.flags&0x65000000))width=add(sub(f(span[1]),f(span[0])),width);
 return Math.max(1,width);
}
//Complete73fc40. Public ordinary paths and modes1/3 add span's first Float;
//mode2 has exact zero offset, while other private modes retain the base offset.
export function nativePedestrianPathOffset(state,actor,kind,span=pedestrianLateralWidthSpan){
 if(!signed(actor?.field130)||!Number.isInteger(actor.flags)||actor.flags<0||actor.flags>0xffffffff||!Array.isArray(span)||span.length!==2||!span.every(finite))throw Error('Original pedestrian path mode/flags and lateral span required');
 const offset=nativePedestrianBasePathOffset(state,kind);
 if(actor.field130===2)return 0;
 return actor.field130===1||actor.field130===3||!(actor.flags&0x5000000)?add(f(span[0]),offset):offset;
}
