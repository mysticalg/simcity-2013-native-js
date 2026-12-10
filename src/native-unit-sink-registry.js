import {nativeReadRoadPropertyArrays} from './road-property-arrays.js';
import {nativeFinalizeSinkDefinition,nativeSinkDefinition} from './sink-definition.js';
import {nativeUnitSinkBinding,nativeFinalizeUnitSinkBindings} from './unit-sink-bindings.js';
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const hex=n=>n.toString(16).padStart(8,'0');
const identityMap=(ids,label)=>{
 if(!Array.isArray(ids)||ids.length>32768||ids.some(id=>!word(id))||new Set(ids).size!==ids.length)throw Error('Unique actual original '+label+' registration identities required');
 return new Map(ids.map((id,index)=>[id,index]));
};
function appendSavedIds(current,saved,label){
 const known=identityMap(current,label),previous=identityMap(saved,'saved '+label);
 for(const id of previous.keys())if(!known.has(id))throw Error('Saved original '+label+' identity is no longer available: '+hex(id));
 return[...saved,...current.filter(id=>!previous.has(id))];
}

// Consistent browser-owned ordinal renaming, like the city road registry.
// It retains original source IDs and never claims process-local index order.
// The caller supplies the SAME reference/rule order used by core bins/rules.
export class NativeUnitSinkRegistry{
 constructor(catalogue,{referenceIds,ruleIds,sinkIds=Object.keys(catalogue?.sinks??{}).map(id=>parseInt(id,16)),saved=null,preserveSavedOrdinals=false}){
  if(catalogue?.format!==1||catalogue.role!=='original-unit-sink-bindings'||Object.keys(catalogue.unresolved??{}).length)
   throw Error('Complete original Unit/sink property catalogue required');
  if(typeof preserveSavedOrdinals!=='boolean')throw Error('Explicit saved original ordinal migration policy required');
  if(saved!==null&&preserveSavedOrdinals){
   if(saved.format!==1||saved.scheme!=='provided-original-identity-order-v1'||Object.keys(saved).some(key=>!['format','scheme','resources','rules','sinks'].includes(key)))throw Error('Saved original sink registry identity mapping differs');
   referenceIds=appendSavedIds(referenceIds,saved.resources,'resource');ruleIds=appendSavedIds(ruleIds,saved.rules,'rule');sinkIds=appendSavedIds(sinkIds,saved.sinks,'sink');
  }
  this.references=identityMap(referenceIds,'resource');this.rules=identityMap(ruleIds,'rule');this.sinkIndices=identityMap(sinkIds,'sink');
  for(const id of catalogue.referencedIds.resources)if(!this.references.has(id))throw Error('Original referenced sink resource is missing from shared registry: '+hex(id));
  for(const id of catalogue.referencedIds.rules)if(!this.rules.has(id))throw Error('Original bound action rule is missing from shared registry: '+hex(id));
  this.mapping={format:1,scheme:'provided-original-identity-order-v1',resources:[...referenceIds],rules:[...ruleIds],sinks:[...sinkIds]};
  if(saved!==null&&!preserveSavedOrdinals&&JSON.stringify(saved)!==JSON.stringify(this.mapping))throw Error('Saved original sink registry identity mapping differs');
  this.catalogue=catalogue;this.propertySets=new Map();
  const allowed=new Set([...catalogue.bindingFields,...catalogue.sinkFields]);
  for(const [key,value]of Object.entries(catalogue.propertySets))this.propertySets.set(key,{identity:value.identity});
  for(const [key,node]of this.propertySets){
   node.getOwned=identity=>{
    if(!word(identity)||!allowed.has(hex(identity)))throw Error('Original Unit/sink property was not recovered');
    const visited=new Set();
    for(let current=key;current!==null;){
     if(visited.has(current))throw Error('Cyclic original sink property inheritance');visited.add(current);
     const properties=catalogue.propertySets[current];if(!properties)throw Error('Original sink property owner is unavailable');
     if(Object.hasOwn(properties.properties,hex(identity)))return{owner:this.propertySets.get(current),value:properties.properties[hex(identity)]};
     current=properties.parent;
    }
    return null;
   };
   node.get=identity=>node.getOwned(identity)?.value??null;
  }
  this.sinks=sinkIds.map(id=>{
   const source=catalogue.sinks[hex(id)],logical=this.propertySets.get(source?.logicalProperties);
   if(!logical)throw Error('Original registered sink property owner is unavailable');
   return nativeFinalizeSinkDefinition(Object.assign(nativeSinkDefinition(),{logicalProperties:logical}),{findReference:id=>this.resourceIndex(id)});
  });
 }
 resourceIndex(id){if(!word(id))throw Error('Original resource identity required');return this.references.get(id)??-1;}
 resourceIdentity(index){const value=this.mapping.resources[index];if(!word(value))throw Error('Original registered resource index required');return value;}
 ruleIndex(id){if(!word(id))throw Error('Original rule identity required');return this.rules.get(id)??-1;}
 sinkIndex(id){if(!word(id))throw Error('Original sink identity required');return this.sinkIndices.get(id)??-1;}
 sinkDefinition(index){const value=this.sinks[index];if(!value)throw Error('Original registered sink index required');return value;}
 bindingsFor(asset,bins){
  const profile=this.catalogue.assets[asset];if(!profile)throw Error('Original Unit binding declaration required');
  const result=[];
  for(const layer of profile.layers){
   const properties=this.propertySets.get(layer.sourceResource);if(!properties)throw Error('Original Unit binding property owner required');
   const arrays=nativeReadRoadPropertyArrays(properties,[{identity:0x0a2725ce,type:32},{identity:0x0a2725cf,type:0x80000020},{identity:0x0af38802,type:0x80000020}]);
   for(let row=0;row<arrays.count;row++){
    const sinkIndex=this.sinkIndex(arrays.values[0][row][0]);if(sinkIndex<0)continue;
    const binding=nativeUnitSinkBinding();binding.sinkIndex=sinkIndex;
    if(arrays.values[1]!==null)binding.actionRuleIndex=this.ruleIndex(arrays.values[1][row][0]);
    if(arrays.values[2]!==null)binding.resourceIndex=this.resourceIndex(arrays.values[2][row][0])<<16>>16;
    result.push(binding);
   }
  }
  return nativeFinalizeUnitSinkBindings(result,bins,{sinkDefinition:index=>this.sinkDefinition(index)});
 }
}
