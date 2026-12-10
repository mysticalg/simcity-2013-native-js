import{nativeCarAttachUnitGeometry as nativeAttachUnitGeometry}from'./car-unit-attachment.js';
import{nativeAttachPedestrianUnitPath}from'./pedestrian-unit-attachment.js';
import{nativeNotifyPedestrianSourceAttached}from'./pedestrian-source-notification.js';
import{nativeFindPedestrianAttachedRecord,nativeCommitAttachedPedestrianPose}from'./pedestrian-attached-pose.js';
import{nativePedestrianPathStyleIndex,nativePedestrianPathWidth,nativePedestrianPathOffset}from'./pedestrian-path-dimensions.js';
import{nativeCarQueueRecordView as nativeFiveWordQueueView}from'./car-queue-record.js';
import{nativeConstructPedestrianPrivateSource}from'./pedestrian-private-world.js';
const signed=n=>Number.isInteger(n)&&n>=-1&&n<=0x7fffffff;
function requireProviders(p,names){if(!p||names.some(key=>typeof p[key]!=='function'))throw Error('Original pedestrian source attachment owners required: '+names.filter(key=>typeof p?.[key]!=='function').join(','));}
//83cac0 for the real walker virtuals.84a20 geometry is genuinely shared;
//its historical car-named implementation receives the walker's749950 path
//consumer here.73e380 notification is ALWAYS invoked after geometry.742420
//initial pose follows only when both native Boolean arguments are enabled.
export function nativeAttachPedestrianToSource(state,common,id,sourceUnit,target,mode,setTarget,commitPose,providers){
 if(!signed(id)||id<0||!signed(sourceUnit)||!signed(target)||!signed(common?.sinkIndex)||![0,1].includes(mode)||typeof setTarget!=='boolean'||typeof commitPose!=='boolean')throw Error('Original pedestrian source attachment arguments required');
 if(sourceUnit<0||common.sinkIndex<0)return false;
 if(!(state?.actors instanceof Map)||!(state.unitPathState?.sourceStates instanceof Map)||!Array.isArray(state.roadStyles)||!Array.isArray(state.publicProfiles))throw Error('Original pedestrian source/road/actor owners required');
 requireProviders(providers,['unitForIndex','unitForReference','unitReference','unitReferenceIndex','resolveUnitScene','resolveUnitSceneForUnit','sinkForIndex','connectionTypeForKey','getCommon','definitionCount','definitionForKind']);
 const actor=state.actors.get(id);if(!actor)throw Error('Original already-started pedestrian actor required');
 const unit=providers.unitForIndex(sourceUnit),kind={value:0x5dfe4d8c},pathState=state.unitPathState;
 const bound={...providers,createUnitSourceState:nativeConstructPedestrianPrivateSource,attachUnitPath:(connection,graph,actualId,source,actualActor,direction,prepare)=>nativeAttachPedestrianUnitPath({roadStyles:state.roadStyles,roadRandom:state.roadRandom},connection,graph,actualId,source,actualActor,direction,prepare,providers)};
 const attached=nativeAttachUnitGeometry(pathState,kind,unit,id,sourceUnit,common.sinkIndex,mode,setTarget,actor,bound);if(!attached)return false;
 if(setTarget)actor.target44=target;
 nativeNotifyPedestrianSourceAttached(state,common,id,sourceUnit,providers);
 if(setTarget&&commitPose){
  const actualUnitIndex=providers.unitReferenceIndex(actor.sourceReference);if(!signed(actualUnitIndex))throw Error('Original attached pedestrian Unit lifetime resolution required');
  const source=pathState.sourceStates.get(actualUnitIndex);if(!source)throw Error('Original attached pedestrian private source map required');
  const raw=nativeFindPedestrianAttachedRecord(source,common,id);if(raw!==null){
   const scene=providers.resolveUnitScene(actor.sourceReference,actor.sourceDefinition48,actor.sourceInstance54);if(scene===null)throw Error('Original attached pedestrian scene graph unavailable');
   const styleProviders={...providers,sourceForReference:reference=>{const index=providers.unitReferenceIndex(reference);if(!signed(index))throw Error('Original private source lifetime index required');return pathState.sourceStates.get(index)??null;}},path=common.queueIdentity>>1,connection=nativePedestrianPathStyleIndex({publicProfiles:state.publicProfiles},actor,path,styleProviders),dimensions={styles:state.roadStyles,definitionCount:providers.definitionCount,definitionForKind:providers.definitionForKind},currentUnit=providers.unitForReference(actor.sourceReference);
   nativeCommitAttachedPedestrianPose(common,actor,nativeFiveWordQueueView(raw),scene.graph,mode,{width:nativePedestrianPathWidth(dimensions,actor,connection),offset:nativePedestrianPathOffset(dimensions,actor,connection),unitFrame:currentUnit?.frame??null});
  }
 }
 return true;
}
