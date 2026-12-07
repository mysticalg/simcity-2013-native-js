const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const rowValid=row=>Array.isArray(row)&&row.length===3&&integer(row[0],-32768,32767)&&integer(row[1],0,255)&&integer(row[2],0,255);
const required=['getPathProperties','getProperty','pathNodeAt','selectRoute','classifyPath','enterPath','requiresCurveTransition','transitionByte'];
const signedWord=n=>n<<16>>16;
// Complete 007289f0 control flow, with explicit route selector, classifiers,
// definition properties and entry-state producer. No substitute route is chosen.
export function nativeVehicleExtendCache(state,cursor,index,routeContext,record,context){
 if(!state||!Array.isArray(state.rows)||state.rows.length!==12||!state.rows.every(row=>Array.isArray(row)&&row.length===3)||!integer(state.controlByte,0,255)||!cursor||!integer(cursor.encoded,-0x80000000,0x7fffffff)||!integer(cursor.path,0,16383)||![0,1].includes(cursor.direction)||!integer(cursor.continuationByte,0,255)||!integer(index,0,11)||!record||!integer(record.agentId,0,0x7fffffff)||!Number.isFinite(record.nextParameter))throw Error('Invalid original cache-extension state');
 if(!context||!integer(context.handler,0,0xffffffff)||required.some(key=>typeof context[key]!=='function'))throw Error('Original cache-extension providers required');
 let continuation=cursor.continuationByte;
 if(continuation!==0){
  const properties=context.getPathProperties(cursor.path);
  if(properties!==null){
   const property=context.getProperty(properties,0x0db613dd);
   if(property!==null&&property.type===1){if(!integer(property.value,0,255))throw Error('Invalid original continuation property');continuation=property.value;}
  }
 }
 const previousPath=cursor.path,previousDirection=cursor.direction,node=context.pathNodeAt(previousPath,previousDirection^1),special=context.handler===0x6afe622f;
 if(!integer(node,-0x80000000,0x7fffffff))throw Error('Invalid original route node');
 const select=retry=>{
  if(special)state.controlByte&=0xfe;
  const result=context.selectRoute(routeContext,{path:cursor.path,direction:cursor.direction,controlBit:special?0:state.controlByte&1,flag3:state.controlByte>>3&1,continuationByte:special?0:continuation,flag2:state.controlByte>>2&1});
  if(!result||!integer(result.encoded,-0x80000000,0x7fffffff)||!integer(result.controlBit,0,255))throw Error('Invalid original route selection');
  cursor.encoded=result.encoded;
  if(!special)state.controlByte=retry?state.controlByte&0xfe:state.controlByte^(state.controlByte^result.controlBit)&1;
 };
 const classify=()=>{const value=context.classifyPath(node,previousPath,cursor.path);if(!integer(value,0,255))throw Error('Invalid original path classification');state.rows[index][1]=value;};
 select(false);state.rows[index]=[-1,3,0];
 if(cursor.encoded===-1)return;
 state.rows[index][0]=signedWord(cursor.encoded);cursor.path=cursor.encoded>>1;cursor.direction=cursor.encoded&1;classify();
 if(cursor.path!==-1&&(state.rows[index][1]!==3||index===0))context.enterPath(state,record.agentId,index===0?Math.fround(record.nextParameter):cursor.direction,cursor.path,cursor.direction);
 if(state.rows[index][1]===8){
  const specialPath=context.requiresCurveTransition(cursor.path);if(typeof specialPath!=='boolean')throw Error('Invalid original curve-transition result');
  if(specialPath){
   cursor.path=previousPath;cursor.direction=previousDirection;select(true);
   state.rows[index][0]=signedWord(cursor.encoded);cursor.path=cursor.encoded>>1;cursor.direction=cursor.encoded&1;classify();
  }
 }
 const value=context.transitionByte(node,previousPath,cursor.path);if(!integer(value,0,255))throw Error('Invalid original transition byte');state.rows[index][2]=value;
}
