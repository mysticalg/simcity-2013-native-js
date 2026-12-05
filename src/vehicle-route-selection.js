import{nativeVehicleRouteRandomFraction,nativeVehicleRouteRandomInteger}from'./vehicle-route-random.js';
const f=Math.fround,MAX=f(3.4028234663852886e38),UNUSED=999999;
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const required=['query','pathStateByte','continuationCount','pathNodeAt','hasNodeRecord','nodePathPredicate','isSpecialPath'];
// Complete 0089c110 selection control with the actual shared-state random
// routines. Queries and graph predicates are required original-state providers.
export function nativeVehicleSelectRoute(context,request){
 if(!request||!integer(request.path,0,16383)||![0,1].includes(request.direction)||!['controlBit','flag3','continuationByte','flag2'].every(k=>integer(request[k],0,255)))throw Error('Invalid original route-selection request');
 if(!context||required.some(k=>typeof context[k]!=='function')||!integer(context.randomState?.word,0,0xffffffff))throw Error('Original route-selection providers required');
 const query=(path,direction)=>{
  const rows=context.query(path,direction);
  if(!Array.isArray(rows)||rows.length>8||rows.some(row=>!row||!integer(row.encoded,-0x80000000,0x7fffffff)||!Number.isFinite(row.cost)||!Number.isFinite(f(row.cost))))throw Error('Invalid original route candidates');
  return rows.map(row=>({encoded:row.encoded,cost:f(row.cost)}));
 };
 const rows=query(request.path,request.direction),pathState=context.pathStateByte(request.path);
 if(!integer(pathState,0,255))throw Error('Invalid original path-state byte');
 let controlBit=request.controlBit;
 const result=encoded=>({encoded,controlBit});
 if(rows.length===0)return result(-1);
 if(rows.length===1)return result(rows[0].encoded);
 if(request.continuationByte!==0){const count=context.continuationCount(request.path,request.direction^1);if(!integer(count,-0x80000000,0x7fffffff))throw Error('Invalid original continuation count');if(count>0)controlBit=1;}
 const node=()=>{const value=context.pathNodeAt(request.path,request.direction^1);if(!integer(value,-0x80000000,0x7fffffff))throw Error('Invalid original route node');return value;};
 const predicate=(name,...args)=>{const value=context[name](...args);if(typeof value!=='boolean')throw Error('Invalid original route predicate');return value;};
 if(rows.length===2&&pathState===0&&!predicate('hasNodeRecord',node())){for(const row of rows)if((row.encoded>>1)!==request.path)return result(row.encoded);}
 for(const row of rows){
  if((row.encoded>>1)!==request.path)continue;
  const currentNode=node();
  if((request.flag2===0&&!predicate('nodePathPredicate',currentNode,request.path))||predicate('isSpecialPath',request.path)){row.cost=MAX;break;}
 }
 if(controlBit!==0){for(const row of rows)if(row.cost!==MAX&&(row.encoded>>1)===request.path){controlBit=0;return result(row.encoded);}}
 let best=-1,bestCost=UNUSED;
 const percent=()=>f(Math.min(100,Math.max(0,nativeVehicleRouteRandomFraction(context.randomState)*100)));
 for(let i=0;i<rows.length;i++){
  const row=rows[i];if(request.continuationByte===0&&(row.encoded>>1)===request.path)row.cost=MAX;
  if(row.cost<=bestCost&&row.cost!==MAX){
   if(row.cost===bestCost&&percent()<50)continue;
   bestCost=row.cost;best=i;
  }
 }
 if(request.flag3!==0&&best!==-1)return result(rows[best].encoded);
 const weights=new Float32Array(rows.length);let accepted=0,sum=0;
 for(let i=0;i<rows.length;i++){
  const row=rows[i],path=row.encoded>>1;let usable=i===best;
  if(!usable&&row.cost!==MAX){const following=query(path,row.encoded&1);usable=following.some(next=>(next.encoded>>1)!==path&&next.cost<=row.cost);}
  if(usable){weights[i]=row.cost===0?1:row.cost;accepted++;sum=f(sum+weights[i]);}
  else weights[i]=UNUSED;
 }
 if(accepted===1){for(let i=0;i<rows.length;i++)if(weights[i]!==UNUSED)return result(rows[i].encoded);}
 let total=0;
 for(let i=0;i<weights.length;i++)if(weights[i]!==UNUSED){weights[i]=f(sum-weights[i]);total=f(total+weights[i]);}
 for(let i=0;i<weights.length;i++)if(weights[i]!==UNUSED)weights[i]=f(f(weights[i]/total)*100);
 const roll=percent();let cumulative=0;
 for(let i=0;i<weights.length;i++)if(weights[i]!==UNUSED){cumulative=f(cumulative+weights[i]);if(roll<=cumulative)return result(rows[i].encoded);}
 const choice=nativeVehicleRouteRandomInteger(context.randomState,pathState===0?rows.length-1:rows.length);let seen=0;
 for(let i=0;i<rows.length;i++)if((rows[i].encoded>>1)!==request.path){if(choice===seen)return result(rows[i].encoded);seen++;}
 return result(rows[seen].encoded);
}
