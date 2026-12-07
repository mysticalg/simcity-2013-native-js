const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const validRow=row=>Array.isArray(row)&&row.length===3&&integer(row[0],-32768,32767)&&integer(row[1],0,255)&&integer(row[2],0,255);
const allocatedRows=rows=>Array.isArray(rows)&&rows.length===12&&rows.every(row=>Array.isArray(row)&&row.length===3);
const dependencies=['getRouteContext','isActivePath','extendCache','initRoute'];
// Complete 007294b0. An inactive path leaves all cache/actor fields untouched.
// A valid starting path is not enough for success: the final extension must
// retain a nonterminal encoded path, as the native return comparison requires.
export function nativeVehicleInitializeRouteCache(state,common,record,path,direction,continuationByte,context){
 if(!state||!allocatedRows(state.rows)||!integer(state.controlByte,0,255)||!integer(common?.sinkIndex,-0x80000000,0x7fffffff)||!integer(record?.agentId,0,0x7fffffff)||!Number.isFinite(record.nextParameter)||!Number.isFinite(Math.fround(record.nextParameter))||!integer(path,-0x80000000,16383)||![0,1].includes(direction)||!integer(continuationByte,0,255))throw Error('Original initial route-cache state required');
 if(!context||['isActivePath','getRouteContext','enterPath','extendCache'].some(name=>typeof context[name]!=='function'))throw Error('Original route initialization providers required');
 if(path<0)return false;
 const active=context.isActivePath(path);if(typeof active!=='boolean')throw Error('Original path-active predicate required');
 if(!active)return false;
 state.controlByte&=0xfe;
 const routeContext=context.getRouteContext(common.sinkIndex,1),encoded=path*2|direction;
 state.rows[0]=[encoded<<16>>16,3,0];
 context.enterPath(state,common,record.agentId,Math.fround(record.nextParameter),path,direction);
 const cursor={encoded,path,direction,continuationByte};
 for(let index=1;index<12;index++){
  if(cursor.encoded===-1)state.rows[index]=[-1,3,0];
  else{
   context.extendCache(state,cursor,index,routeContext,record);
   if(!validRow(state.rows[index])||!integer(cursor.encoded,-0x80000000,0x7fffffff)||!integer(cursor.path,-0x80000000,0x7fffffff)||![0,1].includes(cursor.direction)||!integer(cursor.continuationByte,0,255))throw Error('Original route extension result required');
   if(state.rows[index][1]===8)cursor.continuationByte=0;
  }
 }
 return cursor.encoded!==-1;
}
// Complete 007295e0 cache-shift/refill control flow. Each row is the original
// signed path word followed by raw bytes +2/+3. The route producer and context
// remain required providers; no absent continuation is invented.
export function nativeVehicleShiftRouteCache(state,path,direction,context){
 if(!state||!Array.isArray(state.rows)||state.rows.length!==12||!state.rows.every(validRow)||!integer(state.planIdentity,-0x80000000,0x7fffffff)||!integer(path,0,16383)||![0,1].includes(direction))throw Error('Invalid original route-cache state');
 if(!context||dependencies.some(name=>typeof context[name]!=='function'))throw Error('Original route-cache providers required');
 const encoded=path*2|direction,rows=state.rows;let match=-1;
 // The original deliberately searches future rows 1..11, never current row 0.
 for(let i=1;i<12;i++)if(rows[i][0]===encoded){match=i;break;}
 if(match<0){for(let i=0;i<12;i++)rows[i]=[-1,3,0];context.initRoute(state,path,direction,1);return;}
 let continuationByte=1;
 for(let i=0;i<12;i++){
  if(match+i<12){const source=rows[match+i];if(source[1]===8)continuationByte=0;rows[i]=[...source];}
  else rows[i]=[-1,3,0];
 }
 const routeContext=context.getRouteContext(state.planIdentity,1),cursor={encoded,path,direction,continuationByte};
 for(let i=0;i<12;i++){
  if(cursor.encoded===-1)rows[i][0]=-1;
  else if(rows[i][0]===-1){
   const active=context.isActivePath(cursor.path);if(typeof active!=='boolean')throw Error('Invalid original path-active result');
   if(!active){context.initRoute(state,path,direction,1);return;}
   context.extendCache(state,cursor,i,routeContext);
   if(!validRow(rows[i])||!integer(cursor.encoded,-0x80000000,0x7fffffff)||!integer(cursor.path,-0x80000000,0x7fffffff)||![0,1].includes(cursor.direction)||!integer(cursor.continuationByte,0,255))throw Error('Invalid original cache-extension result');
  }else{cursor.encoded=rows[i][0];cursor.path=cursor.encoded>>1;cursor.direction=cursor.encoded&1;}
 }
}
