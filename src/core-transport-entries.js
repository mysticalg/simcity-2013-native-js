import {initializeResourceBins} from './resource-init.js';
import {nativeTransportInventoryDeliveryByte} from './transport-delivery-properties.js';
import {nativeCoreTransportScene} from './core-transport-scene.js';
import {ResourceBins} from './bin-rules.js';
import {nativeResetCoreTransactionPayload} from './core-transaction-completion.js';
import {coreTransactionResetPosition} from './worker-runtime.js';
const f=Math.fround,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
function scalar(container,identity,type,fallback){
 const property=container?.properties?.[identity];if(property===null||property===undefined||property.type!==type)return fallback;
 if(!Number.isInteger(property.flags)||property.flags<0||property.flags>65535)throw Error('Original core transport property storage required');
 const value=property.flags&0x30?property.value?.[0]:property.value;
 if(type===32){if(!Array.isArray(value)||value.length!==3||!value.every(word))throw Error('Original core transport handler Key required');return value;}
 if(!finite(value))throw Error('Original core transport Float required');return f(value);
}
//Consumed00624280 constructor +006239D0 typed getters and Float scaling.
//A missing logical Float retains its original fresh1/0, then the original
//visual maxSpeed multiplier (fresh1) scales both values in source order.
export function nativeCoreTransportEntry(source){
 if(!word(source?.identity)||!source.simulation||!Object.hasOwn(source,'visual'))throw Error('Original generic core transport entry required');
 const scale=scalar(source.visual,'0a2f86e4',13,1),maxSpeed=f(scalar(source.simulation,'0a2f86e4',13,1)*scale),speedVariance=f(scalar(source.simulation,'0a2f86e5',13,0)*scale),handler=scalar(source.simulation,'0a31a734',32,[0,0,0])[0];
 const propertyOwner=container=>container===null?null:{get:identity=>container.properties[identity.toString(16).padStart(8,'0')]??null};
 const transferInventoryByte=nativeTransportInventoryDeliveryByte(propertyOwner(source.simulation),()=>propertyOwner(source.visual));
 return{identity:source.identity,maxSpeed,speedVariance,handler,transferInventoryByte};
}

//One real core entry namespace. The already-established Vehicle ordinal
//prefix survives; other actual registered entries append without acquiring
//Vehicle shapes/appearances. Every transaction uses this common definition.
export class NativeCoreTransportEntries{
 constructor(catalog,vehicleEntryKeys,saved=null){
  if(catalog?.format!==1||catalog.role!=='original-core-transport-entries'||!Array.isArray(vehicleEntryKeys)||new Set(vehicleEntryKeys).size!==vehicleEntryKeys.length)throw Error('Actual generic entry catalogue and Vehicle registry prefix required');
  const selected=new Set(vehicleEntryKeys);if(vehicleEntryKeys.some(key=>!catalog.entries[key]))throw Error('Original Vehicle entry absent from shared core registry');
  const appended=Object.keys(catalog.entries).filter(key=>!selected.has(key)).sort((a,b)=>catalog.entries[a].identity-catalog.entries[b].identity||a.localeCompare(b));this.entryKeys=[...vehicleEntryKeys,...appended];
  this.mapping={format:1,scheme:'Vehicle-prefix-core-transport-entries-v1',entries:[...this.entryKeys]};if(saved!==null&&JSON.stringify(saved)!==JSON.stringify(this.mapping))throw Error('Saved original generic core entry registry differs');
  this.catalog=catalog;this.vehicleEntryCount=vehicleEntryKeys.length;this.definitions=this.entryKeys.map(key=>nativeCoreTransportEntry(catalog.entries[key]));this.byIdentity=new Map();this.inventory=new Map();this.transports={format:1,transports:{}};
  for(let index=0;index<this.definitions.length;index++){const entry=this.definitions[index];if(this.byIdentity.has(entry.identity))throw Error('Ambiguous original cross-module transport identity');this.byIdentity.set(entry.identity,index);}
 }
 entryIndex(identity){if(!word(identity))throw Error('Original core transport identity required');return this.byIdentity.get(identity)??-1;}
 definition(index){const definition=this.definitions[index];if(!definition)throw Error('Actual registered core transport definition required');return definition;}
 appearanceForEntry(index){this.definition(index);if(index<this.vehicleEntryCount)return index;return nativeCoreTransportScene(this.catalog.entries[this.entryKeys[index]].visual,this.appearanceResolver).appearance;}
 bindAppearanceResolver(resolver){if(typeof resolver!=='function'||this.appearanceResolver)throw Error('One actual registered scene appearance-key owner required');this.appearanceResolver=resolver;return this;}
 prototype(index){
  if(this.inventory.has(index))return this.inventory.get(index);const source=this.catalog.entries[this.entryKeys[index]],definition=this.definition(index);if(source.inventory===null)throw Error('Original unaligned transport declaration owner is not covered');const bins=initializeResourceBins(source.inventory).bins;if(!bins.bins.size)throw Error('Original output-derived transport prototype is not covered');
  const rows=[...bins.bins].map(([resource,bin])=>({resource,amount:bin.amount,capacity:bin.capacity}));const value={handler:definition.handler,bins:rows,maxSpeed:definition.maxSpeed,speedVariance:definition.speedVariance};this.inventory.set(index,value);this.transports.transports[definition.identity.toString(16).padStart(8,'0')]=value;return value;
 }
 transactionDefinitions(identity){const index=this.entryIndex(identity);if(index<0)throw Error('Actual core transport prototype identity required');this.prototype(index);return this.transports;}
 inventoryRecord(index,registry){
  if(!Array.isArray(registry?.mapping?.resources)||typeof registry.resourceIndex!=='function')throw Error('Actual shared resource registry required for prototype assignment');
  const source=this.prototype(index),record={bins:new ResourceBins([])};
  //Core entries and transactions share5DE680's resource-bin constructor.
  //The existing proven624030 reset supplies its literal1/2 limits, revision0
  //and actual registry-sizedFFFF lookup vector before declared rows are filled.
  nativeResetCoreTransactionPayload(record,{position:coreTransactionResetPosition,binIndexSize:registry.mapping.resources.length});
  source.bins.forEach((row,ordinal)=>{const resource=registry.resourceIndex(row.resource);if(resource<0||resource>=record.binIndex.length||ordinal>65535)throw Error('Original prototype resource is absent from shared registry');record.bins.set(row.resource,row.amount,row.capacity);record.binIndex[resource]=ordinal;});
  return{bins:record.bins,binIndex:record.binIndex,binLimits:record.binLimits,binChanges:record.binChanges};
 }
 snapshot(){return{...this.mapping,entries:[...this.entryKeys]};}
}
