const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const list=value=>Array.isArray(value)||(ArrayBuffer.isView(value)&&Number.isInteger(value.length));
// Complete 0089f340 over original active slots and definition/property providers.
// The two raw bytes retain their original IDs; no road-type default is inferred.
export function nativeRoutePathFlags(state,path,providers){
 const graph=state?.graph;
 if(!graph||!Array.isArray(graph.paths)||!list(graph.pathSlots)||!list(graph.nodeKinds)||!list(state.pathFlags)||!list(state.pathStates)||!integer(path,0,Math.min(state.pathFlags.length,state.pathStates.length)-1))throw Error('Invalid original route path-flag state');
 if(!providers||['definitionCount','getDefinition','getProperty'].some(key=>typeof providers[key]!=='function'))throw Error('Original route path-flag providers required');
 let flag=0,direction=0;
 if(path<graph.pathSlots.length){
  const slot=graph.pathSlots[path];if(!integer(slot,0,0xffffffff))throw Error('Invalid original path slot');
  if(!(slot&1)){
   const node=graph.paths[path]?.nodeRecord;if(!integer(node,0,graph.nodeKinds.length-1))throw Error('Missing original path metadata node');
   const rawKind=graph.nodeKinds[node];if(!integer(rawKind,0,0xffffffff))throw Error('Invalid original path metadata kind');const kind=rawKind|0;
   if(kind>=0){
    const count=providers.definitionCount();if(!integer(count,0,0x7fffffff))throw Error('Invalid original definition count');
    if(kind<count){
     const definition=providers.getDefinition(kind);if(!definition||typeof definition!=='object'||!('properties'in definition))throw Error('Original unit definition properties required');
     const byte=key=>{
      if(definition.properties===null)return 0;
      const property=providers.getProperty(definition.properties,key);if(property===null)return 0;
      if(!property||!integer(property.type,0,65535))throw Error('Invalid original typed flag property');if(property.type!==1)return 0;
      if(!integer(property.value,0,255))throw Error('Invalid original flag property byte');return property.value;
     };
     flag=byte(0x0db62aad);direction=byte(0x0f9b2e0f);
    }
   }
  }
 }
 state.pathFlags[path]=flag;state.pathStates[path]=direction;
}
// The caller supplies original runtime registration order explicitly. Hash
// sorting or catalog order is not substituted for the native kind-index table.
export function nativeRoutePathPropertyProviders(source,unitIds){
 if(source?.format!==1||source.namespace!=='40e1c400'||!Array.isArray(source.fields)||!Array.isArray(unitIds)||unitIds.some(id=>typeof id!=='string'||!Object.hasOwn(source.definitions??{},id)))throw Error('Original resolved path definitions and registration order required');
 return {
  definitionCount:()=>unitIds.length,
  getDefinition(kind){if(!integer(kind,0,unitIds.length-1))throw Error('Unknown original path-definition index');return {properties:source.definitions[unitIds[kind]]};},
  getProperty(properties,key){const field=key.toString(16).padStart(8,'0');if(!source.fields.includes(field))throw Error('Original path property was not recovered');const value=properties[field];return value??null;}
 };
}
