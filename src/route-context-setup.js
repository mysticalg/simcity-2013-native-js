const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const list=value=>Array.isArray(value)||(ArrayBuffer.isView(value)&&Number.isInteger(value.length));
// Recovered logical fields of 0089fb30 -> 0070ef90 -> 00c2cfc0.
// Unwritten fields (including definition, direction and mode) are absent until
// 0089fe20 configures them. Native pointers, allocator words and unrelated
// inherited fields are not fabricated as gameplay data.
export function nativeRouteContextConstruct(){
 return {graph:null,pathWeights:[null,null],allowedKinds:Array(8).fill(0),totalCount:0,field34:0,configuration:{word6c:10,float70:10,float74:1,float78:2},continuationCounts:[[],[]],costRecords:[[],[]],pathFlags:[],pathStates:[],heap:{records:[],entries:[]}};
}
// Complete 0089fe20 field/control behavior over recovered fields. Native
// reserve(2048) calls are a JavaScript storage adaptation, not logical resizes.
export function nativeRouteContextConfigure(state,bindings,propertyProvider){
 if(!state||!state.configuration||!list(state.allowedKinds)||state.allowedKinds.length!==8||!bindings?.graph||!bindings.definitions||!Array.isArray(bindings.pathWeights)||bindings.pathWeights.length!==2||bindings.pathWeights.some(rows=>!list(rows))||!list(bindings.allowedKinds)||bindings.allowedKinds.length!==8||Array.from(bindings.allowedKinds).some(n=>!integer(n,0,0xffffffff))||!integer(bindings.modeByte,0,0xffffffff)||!integer(bindings.directionInput,0,0xffffffff))throw Error('Original route context configuration bindings required');
 if(propertyProvider!==null&&typeof propertyProvider?.getProperty!=='function')throw Error('Original route configuration property provider required');
 state.definitions=bindings.definitions;state.graph=bindings.graph;state.pathWeights=[bindings.pathWeights[0],bindings.pathWeights[1]];state.totalCount=0;state.field34=0;
 for(let i=0;i<8;i++)state.allowedKinds[i]=bindings.allowedKinds[i];
 if(propertyProvider!==null)for(const[key,type,field]of[[0x0a45647e,9,'word6c'],[0x0a45647f,13,'float70'],[0x0a456480,13,'float74'],[0x0a456481,13,'float78']]){
  const property=propertyProvider.getProperty(key);if(property===null)continue;
  if(!property||!integer(property.type,0,65535))throw Error('Invalid original route configuration property');if(property.type!==type)continue;
  if(type===9){if(!integer(property.value,-0x80000000,0x7fffffff))throw Error('Invalid original route configuration Int32');state.configuration[field]=property.value>>>0;}
  else {if(!Number.isFinite(property.value)||!Number.isFinite(Math.fround(property.value)))throw Error('Invalid original route configuration Float');state.configuration[field]=Math.fround(property.value);}
 }
 state.modeByte=bindings.modeByte&255;state.controlByte105=0;state.directionFlag=(bindings.directionInput&255)!==0?1:0;
}
