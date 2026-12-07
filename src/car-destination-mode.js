import {nativeCarBooleanProperty,nativeCarSourceSupportsSink,nativeCarAttachToSource} from './car-source-attachment.js';
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
// 0071e350 is the SAME predicate used for source attachment. Its Boolean
// argument selects the authored path kind; no destination path is invented.
export function nativeCarTargetHasPath(unit,sink,flag,p){return nativeCarSourceSupportsSink(unit,sink,flag,p);}
// Complete 0071e4d0 /0071e470. The target's unit reference resolves before
// its actual property container/type/storage is tested. Missing is false;
// unavailable catalogue coverage must still fail in the property adapter.
export function nativeCarTargetArrivalMode(target,special,p){
 if(!signed(target?.unitIndex)||typeof special!=='boolean'||typeof p?.unitForIndex!=='function')throw Error('Original destination unit owner required');
 const unit=p.unitForIndex(target.unitIndex);if(unit===null)return false;
 if(!unit||!Object.hasOwn(unit,'properties'))throw Error('Original destination unit properties required');
 return nativeCarBooleanProperty(unit.properties,special?0x0d63733e:0x0c904c0b);
}
// Complete 0071e5c0 /0071e580 over the actual registered sink owner.
export function nativeCarSinkArrivalMode(sink,special){
 if(typeof special!=='boolean'||!sink||!Object.hasOwn(sink,'properties'))throw Error('Original destination sink properties required');
 return nativeCarBooleanProperty(sink.properties,special?0x0d63733e:0x0c904c0b);
}
// Complete 0071e9b0 (the car handler's actual virtual+118). Registered rule
// ordinals select the unit's instance record before genuine prepared inbound
// attachment. Its return is always true, including attachment failure.
export function nativeCarEnterTargetUnit(common,id,target,p){
 if(!signed(id)||id<0||!signed(target?.unitIndex)||!signed(target.ruleIndex)||target.ruleIndex<0||typeof p?.unitForIndex!=='function')throw Error('Original target unit entry identities required');
 const unit=p.unitForIndex(target.unitIndex),instance=unit?.ruleInstances?.[target.ruleIndex];
 if(!signed(instance))throw Error('Original registered target rule instance required');
 nativeCarAttachToSource(common,id,target.unitIndex,instance,0,true,true,p);return true;
}
