import {nativeRoadKeyArray} from './road-connection-mask.js';
import {nativeCarAttachUnitGeometry} from './car-unit-attachment.js';
import {nativeCarCommitAttachedPose} from './car-unit-pose.js';
const f=Math.fround,signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const vector=v=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Number.isFinite(f(n)));
const predicate=n=>{if(typeof n!=='boolean')throw Error('Original attachment predicate required');return n;};
function consumers(providers,keys){if(!providers||keys.some(key=>typeof providers[key]!=='function'))throw Error('Original source attachment providers required');}
function keyArray(properties,key){
 if(properties===null)return null;
 if(typeof properties?.get!=='function')throw Error('Original source property container required');
 const property=properties.get(key);if(property===null)return null;
 if(!Number.isInteger(property?.type))throw Error('Original source property type required');
 if(property.type!==32)return null;
 if(!Number.isInteger(property.flags)||property.flags<0||property.flags>65535)throw Error('Original source property flags required');
 if(!(property.flags&0x10))return null;
 return nativeRoadKeyArray(new Map([[key,property]]),key);
}
export function nativeCarBooleanProperty(properties,key){
 if(properties===null)return false;
 if(typeof properties?.get!=='function')throw Error('Original source property container required');
 const property=properties.get(key);if(property===null)return false;
 if(!Number.isInteger(property?.type))throw Error('Original source property type required');
 if(property.type!==1)return false;
 if(!Number.isInteger(property.flags)||property.flags<0||property.flags>65535)throw Error('Original source property flags required');
 const value=property.flags&0x30?property.value?.[0]:property.value;
 if(typeof value==='boolean')return value;
 if(!Number.isInteger(value)||value<0||value>255)throw Error('Original source Boolean byte required');
 return value!==0;
}
const booleanProperty=nativeCarBooleanProperty;

// Complete 0071e350. The second Key array is required even though this
// predicate does not inspect its values. The optional third array selects
// entry/exit kinds; an absent array accepts any matching sink identity.
export function nativeCarSourceSupportsSink(sourceUnit,sinkIndex,outbound,providers){
 if(!signed(sourceUnit)||!signed(sinkIndex)||typeof outbound!=='boolean')throw Error('Original source/sink identities required');
 consumers(providers,['unitForIndex','sinkForIndex']);
 const unit=providers.unitForIndex(sourceUnit);if(unit===null)return false;
 const sinks=keyArray(unit?.properties,0x0cffe03d);if(sinks===null)return false;
 if(keyArray(unit.properties,0x0cfec186)===null)return false;
 const kinds=keyArray(unit.properties,0x0d1a7636)??[],sink=providers.sinkForIndex(sinkIndex);
 if(!word(sink?.identity))throw Error('Original sink definition identity required');
 if(kinds.length&&kinds.length<sinks.length)throw Error('Original source kind array is shorter than its sink array');
 return sinks.some((key,index)=>key[0]===sink.identity&&(!kinds.length||kinds[index][0]===(outbound?0x8d31b469:0x01994745)||kinds[index][0]===0x5dfe4d8c));
}

// Complete 0083ccc0 with the actual Vehicle 0071e530/0071e600 predicates.
// Reference +10 is deliberately distinct from preparation's +8 reference.
export function nativeCarAlternateAdmissionAllowed(id,sinkIndex,providers){
 if(!signed(id)||id<0||!signed(sinkIndex))throw Error('Original car and sink identities required');
 consumers(providers,['transactionUnit','sinkForIndex','unitDefinitionProperties']);
 const unit=providers.transactionUnit(id,16);
 let allowed=unit!==null&&booleanProperty(unit?.properties,0x0c907ce5);
 if(!allowed&&sinkIndex!==-1)allowed=booleanProperty(providers.sinkForIndex(sinkIndex)?.properties,0x0c907ce5);
 if(unit!==null&&allowed){
  if(!word(unit?.definitionId))throw Error('Original source unit definition identity required');
  if(booleanProperty(providers.unitDefinitionProperties(unit.definitionId),0x0c91dba7))return false;
 }
 return allowed;
}

// Complete 0083cd80. A consumed visual spawn point can return true with the
// original sentinel pose; that must not replace the common record's pose.
export function nativeCarPrepareSpawnPose(common,id,providers){
 if(!signed(id)||id<0||!signed(common?.sinkIndex))throw Error('Original spawn common record required');
 consumers(providers,['transactionUnitIndex','visualUnitForIndex','sinkForIndex','consumeSpawnPose']);
 const unitIndex=providers.transactionUnitIndex(id,16);if(!signed(unitIndex))throw Error('Original source reference resolution required');
 if(unitIndex<0)return false;
 const unit=providers.visualUnitForIndex(unitIndex);if(unit===null)return false;
 const sink=providers.sinkForIndex(common.sinkIndex);if(!word(sink?.identity))throw Error('Original spawn sink identity required');
 const pose=providers.consumeSpawnPose(unit,sink.identity);
 if(pose===null)return false;
 if(!vector(pose?.position)||!vector(pose.direction)||!vector(providers.spawnPoseSentinel))throw Error('Original spawn pose and runtime sentinel required');
 if(!pose.position.every((n,i)=>f(n)===f(providers.spawnPoseSentinel[i]))){common.position=pose.position.map(f);common.direction=pose.direction.map(f);}
 return true;
}

// Complete 0083cac0. Vehicle's +120 method is the verified 0058ec50 RET8,
// so there is no invented notification. Unit geometry uses the recovered
// body and attached-pose commit by default, with actual frame resolution.
export function nativeCarAttachToSource(common,id,sourceUnit,target,arg4,setTarget,commitPose,providers){
 if(!signed(id)||id<0||!signed(sourceUnit)||!signed(target)||!signed(arg4)||typeof setTarget!=='boolean'||typeof commitPose!=='boolean'||!signed(common?.sinkIndex))throw Error('Original source attachment arguments required');
 if(sourceUnit<0||common.sinkIndex<0)return false;
 consumers(providers,['getBaseActor','unitForIndex']);
 if(providers.attachUnitGeometry!==undefined&&typeof providers.attachUnitGeometry!=='function')throw Error('Original unit geometry consumer required');
 if(providers.commitAttachedPose!==undefined&&typeof providers.commitAttachedPose!=='function')throw Error('Original attached pose consumer required');
 const actor=providers.getBaseActor(id),unit=providers.unitForIndex(sourceUnit),kind={value:0x5dfe4d8c};
 if(!actor||typeof actor!=='object')throw Error('Original attachment base actor required');
 const attached=providers.attachUnitGeometry?providers.attachUnitGeometry(kind,unit,id,sourceUnit,common.sinkIndex,arg4,setTarget,actor):nativeCarAttachUnitGeometry(providers.unitPathState,kind,unit,id,sourceUnit,common.sinkIndex,arg4,setTarget,actor,providers);
 if(!predicate(attached))return false;
 if(!word(kind.value))throw Error('Original attachment kind required');
 if(setTarget)actor.target44=target;
 if(setTarget&&commitPose){if(providers.commitAttachedPose)providers.commitAttachedPose(actor,id,arg4,kind.value);else nativeCarCommitAttachedPose(providers.unitPathState,actor,common,id,arg4,kind.value,providers);}
 return true;
}
