import{nativeCoreTransportScene}from'./core-transport-scene.js';
import{nativePedestrianOptionTable}from'./pedestrian-appearance-selection.js';
import{appearanceInitialPosition,appearanceInitialRotation,vehicleSceneZeroReference,vehicleSceneInitialPosition,vehicleSceneInitialRotation}from'./vehicle-render-runtime.js';
const f=Math.fround,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,hex=n=>n.toString(16).padStart(8,'0');
//The actual780E00 frame prefix over the recovered three worker appearances.
//Their Vector/Euler overrides are proven absent, not assumed from an omitted
//catalogue column. All three inherit the original Float scale1.05.
export function nativePedestrianAppearanceFrame(definition){
 const properties=definition?.properties;if(!properties||['00fba610','00fba611','00fba613'].some(key=>!Object.hasOwn(properties,key)))throw Error('Original Sim appearance transform property coverage required');
 if(properties['00fba610']!==null||properties['00fba613']!==null)throw Error('Original Sim appearance Vector/Euler override is outside this recovered family');
 const frame={flags:0,revision:0,position:[...appearanceInitialPosition],scale:1,rotation:[...appearanceInitialRotation]},scale=properties['00fba611'];
 if(scale!==null&&scale.type===13){if(!Number.isInteger(scale.flags)||scale.flags<0||scale.flags>65535)throw Error('Original Sim appearance Float storage required');const value=scale.flags&0x30?scale.value?.[0]:scale.value;if(!Number.isFinite(value)||!Number.isFinite(f(value)))throw Error('Original Sim appearance Float scale required');frame.scale=f(value);frame.revision++;}return frame;
}
//One scene registry joins original explicit appearanceKeys to the canonical
//shared entry namespace. Host stable IDs replace native appearance-object
//addresses; the actual Key/resource/options/transform identity is preserved.
export class NativePedestrianSceneRegistry{
 constructor({entries,catalog,properties}){
  if(!Array.isArray(entries?.entryKeys)||typeof entries.definition!=='function'||catalog?.format!==1||catalog.handler!=='e7565405'||properties?.role!=='original-pedestrian-scene-properties'||properties.initializer!=='00780e00')throw Error('Actual global entries, original Sim catalogue and scene property owners required');
  this.entries=Array(entries.entryKeys.length).fill(null);this.appearances=new Map();this.appearanceKeys=new Map();this.coreEntries=entries;
  for(const[identity,transport]of Object.entries(catalog.transports)){
   const index=entries.entryIndex(parseInt(identity,16));if(index<0||entries.definition(index).handler!==0xe7565405)throw Error('Original registered Sim transport identity required');const options=catalog.appearances[transport.appearance],source=properties.appearances[transport.appearance];if(!options||options.source!==source?.resource)throw Error('Original Sim appearance property identity differs');
   const parts=source.resource.split(':').map(part=>Number.parseInt(part,16));if(parts.length!==3||!parts.every(word))throw Error('Original Sim appearance resource Key required');const label=parts.map(hex).join(':');let appearance=this.appearances.get(label);
   if(!appearance){appearance={index,frame:nativePedestrianAppearanceFrame(source),options:nativePedestrianOptionTable(options.properties)};this.appearances.set(label,appearance);}
   const entry=entries.catalog.entries[entries.entryKeys[index]],resolved=nativeCoreTransportScene(entry.visual,key=>{if(key[0]!==parts[2]||key[1]!==0&&key[1]!==parts[0]||key[2]!==parts[1])throw Error('Original Sim transport references a different appearance Key');this.appearanceKeys.set(key.map(hex).join(':'),appearance);return appearance.index;});
   if(resolved.appearance!==appearance.index)throw Error('Original Sim scene appearance resolution differs');this.entries[index]=appearance;
  }
 }
 appearanceForKey(key){if(!Array.isArray(key)||key.length!==3||!key.every(word))throw Error('Original registered scene appearance Key required');const label=key.map(hex).join(':'),appearance=this.appearanceKeys.get(label);if(!appearance)throw Error('Original scene appearance resources are not registered: '+label);return appearance.index;}
 bind(){this.coreEntries.bindAppearanceResolver(key=>this.appearanceForKey(key));return this;}
 scene({visualRows,clock,afterSubmit}){if(!(visualRows instanceof Map)||typeof clock!=='function'||typeof afterSubmit!=='function')throw Error('Actual observed visual rows, animation clock and graphics consumer required');return{entries:this.entries,visualRows,clock,afterSubmit,runtime:{zeroDirectionReference:vehicleSceneZeroReference,sceneInitialPosition:vehicleSceneInitialPosition,sceneInitialRotation:vehicleSceneInitialRotation}};}
}
