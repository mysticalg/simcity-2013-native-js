const word=value=>Number.isInteger(value)&&value>=0&&value<=0xffffffff;
const finite=value=>Number.isFinite(value)&&Number.isFinite(Math.fround(value));

//007334c3..007334fb. The definition is still a resource identity here.
//Its registry kind must be resolved through the world's own mapping.
export function nativeCarHandlerRoadDefaults(handlerIdentity){
 if(!word(handlerIdentity))throw Error('Original transport handler identity required');
 const vehicle=handlerIdentity===0x54abdf8c||handlerIdentity===0xcad37bd0;
 return {
  distance2a4:vehicle?3:50,
  defaultConnectionDefinition:vehicle?0x03106c2e:0x38758f9c,
 };
}

//00723640's active-path branch with both006c79b0 node queries absent.
//The empty-node result comes from the actual manager, not graph degree.
//When either endpoint has a record, its original boundary projection owner
//must produce the trimmed table instead of accepting these full intervals.
export function nativeCarNoNodeLaneIntervals(graph,path,geometry,previous,complete=false){
 if(!graph||!Array.isArray(graph.paths)||!Array.isArray(graph.pathSlots)||
    !Number.isInteger(path)||path<0||path>=graph.paths.length||!word(graph.pathSlots[path])||
    geometry?.graph!==graph||!(geometry.nodes instanceof Map))
  throw Error('Original public path and its actual node-manager owner required');
 if(graph.pathSlots[path]&1){
  if(!previous||!(complete?['minimum','maximum','oppositeMinimum','oppositeMaximum']:['minimum','maximum']).every(key=>Array.isArray(previous[key])&&previous[key].length===4&&previous[key].every(finite)))
   throw Error('Retained inactive-path lane storage required');
  return previous;
 }
 const nodes=graph.paths[path]?.nodes;
 if(!Array.isArray(nodes)||nodes.length!==2||!nodes.every(value=>Number.isInteger(value)&&value>=0))
  throw Error('Original public path endpoints required');
 if(nodes.some(node=>geometry.nodes.has(node)))
  throw Error('Original endpoint-record boundary projection required');
 return {minimum:[0,0,0,0],maximum:[1,1,1,1],...(complete?{oppositeMinimum:[0,0,0,0],oppositeMaximum:[1,1,1,1]}:{})};
}
