import {nativeBuildConnectedUnitPathScene} from './unit-road-connector.js';
import {unitEntryOrigin,unitEntryAxes} from './worker-frame-runtime.js';
import {nativeCarAdmissionProperties} from './car-admission-properties.js';
const WALKER_CONNECTION=0x418a18b1,word=value=>Number.isInteger(value)&&value>=0&&value<=0xffffffff;
//Concrete walker Unit/scene metadata over the existing shared core lifetime
//views. Vehicle scenes and their creation filters stay in their own WeakMap;
//737120 asks6D23A0 for418A18B1, not the Vehicle03106C2E entrance.
export class NativePedestrianSourceOwners{
 constructor({sharedSource,roadRuntime,routing,entries,assets}){
  if(!sharedSource?.hiddenSinks||typeof sharedSource.unitForIndex!=='function'||typeof sharedSource.unitReferenceIndex!=='function'||roadRuntime?.roadWorld?.graph!==routing?.graph||typeof roadRuntime.unitGeometryDefinition!=='function'||typeof roadRuntime.placementFrameForUnit!=='function'||!Array.isArray(entries?.entryKeys)||assets?.carAdmissionProperties?.format!==1)throw Error('Actual shared pedestrian Unit, road geometry, point routing and generic entry owners required');
  Object.assign(this,{sharedSource,roadRuntime,routing,entries,assets});this.scenes=new WeakMap();
  this.owners={...sharedSource.owners,
   canReach:(rule,context,record)=>this.canReach(rule,context,record),
   prepareUnitScene:(unit,filter)=>{if(filter!==WALKER_CONNECTION)throw Error('Original walker scene creation filter required');return this.prepareUnitScene(unit);},
   resolveUnitSceneForUnit:unit=>this.prepareUnitScene(unit),resolveUnitScene:(reference,definition,selector)=>this.resolveUnitScene(reference,definition,selector),
   entryProperties:entry=>{const key=entries.entryKeys[entry];if(!key)throw Error('Original shared walker entry index required');return nativeCarAdmissionProperties(assets.carAdmissionProperties,'entries',key,'simulation');},
   resolveEntry:identity=>entries.entryIndex(identity),contextForSink:(sink,create)=>routing.contextForSink(sink,create),
   definitionCount:()=>roadRuntime.registration.mapping.identities.length,definitionForKind:kind=>roadRuntime.registration.registry.get(kind),
  };
 }
 prepareUnitScene(unit){
  const source=this.sharedSource,known=source.unitViews.get(unit);if(!known)throw Error('Actual shared Unit typed-property owner required for walker scene');
  source.hiddenSinks.current(source.core.units.indexOf(unit));const selector=known.view.record.root.runtime.propertySelector;
  const resource=source.unitPropertyView(known.view,source.assets.workerWorldProperties.units[known.view.record.asset],source.assets.citizenUnitProperties.units[known.view.record.asset]).resource,old=this.scenes.get(unit);
  if(old?.selector===selector&&old.resource===resource)return old.scene;
  const road=this.roadRuntime,scene=nativeBuildConnectedUnitPathScene(unit.properties,WALKER_CONNECTION,{roadGraph:routingGraph(this.routing),frameDefaults:{origin:unitEntryOrigin,axes:unitEntryAxes}},unit,WALKER_CONNECTION,{
   connectionTypeForKey:identity=>road.registration.byIdentity.get(identity)??-1,unitGeometryDefinition:road.unitGeometryDefinition,placementFrameForUnit:road.placementFrameForUnit,roadDefinitionForType:kind=>road.registration.registry.get(kind),
  });
  const value={properties:unit.properties,graph:scene.graph,pathSamples:scene.pathSamples};this.scenes.set(unit,{selector,resource,scene:value});return value;
 }
 resolveUnitScene(reference,definition,selector){const slot=this.sharedSource.unitReferenceIndex(reference);if(slot<0)return null;const unit=this.sharedSource.unitForIndex(slot);if(unit.definitionId!==definition||unit.instance2ac!==selector)return null;return this.prepareUnitScene(unit);}
 canReach(rule,context,record){
  const shared=this.sharedSource,sinks=shared.hiddenSinks,source=record??[...sinks.views.values()].find(view=>view.record.root.local===context?.local)?.record,reference=source?.root.runtime.reference;
  if(!reference||!word(reference.stamp)||sinks.hidden.pool.resolve(reference)!==reference.slot||sinks.current(reference.slot).record!==source)throw Error('Actual current pedestrian source Unit reference required');
  return this.routing.canReach(rule,shared.unitForIndex(reference.slot));
 }
}
function routingGraph(routing){if(!routing?.graph)throw Error('Actual walker city graph required');return routing.graph;}
