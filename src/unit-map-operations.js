const int=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const i32=n=>n|0;
function prepare(operations,maps,spans){
 if(!Array.isArray(operations)||operations.length<1||operations.length>8||typeof maps?.get!=='function'||!Array.isArray(spans))throw Error('Original map operations, owned fields and Unit region spans required');
 let width,height;
 const rows=operations.map(operation=>{
  if(!word(operation?.resource)||!int(operation.input)||!int(operation.output))throw Error('Invalid original map operand');
  const map=maps.get(operation.resource);
  if(!map||!Number.isInteger(map.width)||map.width<1||!Number.isInteger(map.height)||map.height<1||!(map.values instanceof Int32Array)||map.values.length!==map.width*map.height||!int(map.capacity)||map.capacity<0||typeof map.total!=='bigint'||!word(map.revision))throw Error('Missing original owned map field');
  if(width!==undefined&&(map.width!==width||map.height!==height))throw Error('Original Unit map fields must share their grid');
  width=map.width;height=map.height;
  return {operation,map,lower:operation.input,upper:operation.output<0?-1-operation.output:i32(map.capacity+operation.input-operation.output),delta:operation.output<0?0:i32(operation.output-Math.max(0,operation.input))};
 });
 for(const span of spans)if(!Array.isArray(span)||span.length!==3||!span.every(Number.isInteger)||span[0]<0||span[0]>=height||span[1]<0||span[1]>span[2]||span[2]>width)throw Error('Invalid original Unit map region span');
 return {rows,width};
}
const qualifies=(rows,index)=>rows.every(row=>row.map.values[index]>=row.lower&&row.map.values[index]<=row.upper);

// Complete 006163a0 / 006167a0 operand and cell traversal semantics. max=0
// counts one application per qualifying cell; positive max includes the
// native per-cell repeat capacity and retains the full available count.
export function countNativeUnitMapOperations(operations,maps,spans,max=0){
 if(!Number.isInteger(max)||max<0||max>0x7fffffff)throw Error('Original map application limit required');
 const {rows,width}=prepare(operations,maps,spans);let available=0;
 for(const [y,start,end]of spans)for(let x=start;x<end;x++){
  const index=y*width+x;if(!qualifies(rows,index))continue;
  let count=1;
  if(max){count=0x7fffffff;for(const row of rows){const value=row.map.values[index],n=row.delta>0?Math.trunc((row.map.capacity-value)/row.delta):row.delta<0?-Math.trunc(value/row.delta):1;count=Math.min(count,n);}}
  available=i32(available+count);
 }
 return {count:max?Math.min(max,available):available,available};
}

// Original 00616530 writes the first requested qualifying cells. The sole
// limited residential create rule has only zero deltas; 006169d0 cannot
// change that field or its revision. Nonzero limited distribution remains
// guarded until its separate native proportional distribution is ported.
export function applyNativeUnitMapOperations(operations,maps,spans,count,{max=0}={}){
 if(!Number.isInteger(count)||count<0||count>0x7fffffff)throw Error('Original map application count required');
 const {rows,width}=prepare(operations,maps,spans);
 if(max&&rows.some(row=>row.delta!==0))throw Error('Unsupported limited native map distribution');
 const eligibility=countNativeUnitMapOperations(operations,maps,spans,max);if(count>eligibility.count)throw Error('Native map eligibility changed before write');
 if(!count||max)return {applied:count,changes:[]};
 const totals=rows.map(()=>0),changes=[];let left=count;
 outer:for(const [y,start,end]of spans)for(let x=start;x<end;x++){
  const index=y*width+x;if(!qualifies(rows,index))continue;
  for(let i=0;i<rows.length;i++){const row=rows[i],before=row.map.values[index];row.map.values[index]=i32(before+row.delta);totals[i]=i32(totals[i]+row.delta);if(row.delta)changes.push({resource:row.operation.resource,index,before,after:row.map.values[index]});}
  if(!--left)break outer;
 }
 for(let i=0;i<rows.length;i++)if(totals[i]){const map=rows[i].map;map.total=BigInt.asIntN(64,map.total+BigInt(totals[i]));map.revision=(map.revision+1)>>>0;}
 return {applied:count,changes};
}
