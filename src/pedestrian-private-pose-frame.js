import{nativeCarQueueRecordView as nativeQueueRecordView}from'./car-queue-record.js';
import{nativePedestrianUnitPathCurve}from'./pedestrian-unit-attachment.js';
import{nativeCommitPedestrianQueuePose}from'./pedestrian-queue-pose.js';
import{nativePedestrianPathStyleIndex,nativePedestrianPathWidth,nativePedestrianPathOffset}from'./pedestrian-path-dimensions.js';
const index=n=>Number.isInteger(n)&&n>=0&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
//Complete7430a0 traversal with actual741e40 pose/dimension consumers. Existing
//raw private queues are the sole inputs: this never spawns an actor or makes
//a second lane record. A lifetime-valid source and authored graph are required.
export function nativeCommitPrivatePedestrianPoses(state,providers){
 if(!(state?.unitPathState?.sourceStates instanceof Map)||!(state.actors instanceof Map)||!Array.isArray(state.roadStyles)||!Array.isArray(state.publicProfiles)||!providers||['isUnitValid','commonCount','getCommon','resolveUnitScene','unitForReference','unitReferenceIndex','resolveUnitSceneForUnit','definitionCount','definitionForKind'].some(key=>typeof providers[key]!=='function'))throw Error('Original private pedestrian pose ownership required');
 const count=providers.commonCount();if(!index(count))throw Error('Original pedestrian common allocation count required');let committed=0;
 const styleProviders={...providers,sourceForReference:reference=>{const sourceIndex=providers.unitReferenceIndex(reference);if(!Number.isInteger(sourceIndex)||sourceIndex< -1||sourceIndex>0x7fffffff)throw Error('Original private source lifetime resolution required');return state.unitPathState.sourceStates.get(sourceIndex)??null;}},dimensions={styles:state.roadStyles,definitionCount:providers.definitionCount,definitionForKind:providers.definitionForKind};
 for(const[sourceIndex,source]of state.unitPathState.sourceStates){
  if(!index(sourceIndex)||!Array.isArray(source?.pathRows))throw Error('Original private pedestrian source row owner required');const valid=providers.isUnitValid(sourceIndex);if(typeof valid!=='boolean')throw Error('Original private source validity Boolean required');if(!valid)continue;
  for(let path=0;path<source.pathRows.length;path++){
   const queues=source.pathRows[path]?.queues;if(!Array.isArray(queues)||queues.length!==2)throw Error('Original private pedestrian directional queues required');if(queues.every(queue=>Array.isArray(queue)&&queue.length===0))continue;
   for(let direction=0;direction<2;direction++){
    const queue=queues[direction];if(!Array.isArray(queue)||queue.length>100000)throw Error('Original bounded private pedestrian queue required');const length=queue.length;
    for(let cursor=0;cursor<length;cursor++){
     const raw=queue[cursor];if(!Array.isArray(raw)||raw.length!==5||!raw.every(word))throw Error('Original canonical private pedestrian row required');const id=raw[4]|0;if(id<0||id>=count)continue;const actor=state.actors.get(id);if(!actor)continue;
     const scene=providers.resolveUnitScene(actor.sourceReference,actor.sourceDefinition48,actor.sourceInstance54);if(scene===null)continue;if(!Array.isArray(scene?.graph?.pathSlots))throw Error('Original authored private graph allocation owner required');if(path>=scene.graph.pathSlots.length)break;
     const controls=nativePedestrianUnitPathCurve(scene.graph,path),kind=nativePedestrianPathStyleIndex({publicProfiles:state.publicProfiles},actor,path,styleProviders),unit=providers.unitForReference(actor.sourceReference),common=providers.getCommon(id);
     nativeCommitPedestrianQueuePose(common,actor,nativeQueueRecordView(raw),controls,direction,{width:nativePedestrianPathWidth(dimensions,actor,kind),offset:nativePedestrianPathOffset(dimensions,actor,kind),targets:state.targets,unitFrame:unit?.frame??null});committed++;
    }
   }
  }
 }
 return committed;
}
