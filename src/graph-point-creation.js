import{nativeIndexPoolAllocate}from'./graph-construction.js';
const f=Math.fround,integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max,word=n=>integer(n,0,0xffffffff),signed=n=>integer(n,-0x80000000,0x7fffffff),vector=p=>Array.isArray(p)&&p.length===3&&p.every(n=>Number.isFinite(n)&&Number.isFinite(f(n)));
// 0060b3a0. The raw three-word point record and six-word group record retain
// their original field order; unrelated words are not renamed or reset.
function attachPoint(graph,point){
 const record=graph.pointRecords[point];if(!Array.isArray(record)||record.length!==3||!record.every(signed))throw Error('Original graph point record required');
 if(graph.groupStack.length===0){record[1]=-1;record[2]=-1;return;}
 const group=graph.groupStack[graph.groupStack.length-1],row=graph.groups[group];record[1]=group;record[2]=row[2];row[3]=(row[3]+1)|0;row[2]=point;graph.groupChangeCount=(graph.groupChangeCount+1)>>>0;graph.changeCount=(graph.changeCount+1)>>>0;
}
function addPoints(graph,positions,kind){
 if(!graph||!['freePoints','pointSlots','pointRecords','nodePositions','nodeFirstEncoded','groups','groupStack'].every(key=>Array.isArray(graph[key]))||graph.nodePositions.length!==graph.pointSlots.length||graph.pointRecords.length!==graph.pointSlots.length||!['pointChangeCount','groupChangeCount','changeCount'].every(key=>word(graph[key]))||!Array.isArray(positions)||positions.length>100000||positions.some(p=>!vector(p)))throw Error('Original graph point creation state required');
 if(kind!==null&&!signed(kind))throw Error('Original typed point kind required');
 if(graph.groupStack.length){const group=graph.groupStack[graph.groupStack.length-1],row=graph.groups[group];if(!integer(group,0,graph.groups.length-1)||!Array.isArray(row)||row.length!==6||!row.every(signed))throw Error('Original active graph group required');}
 const ids=[];
 for(const position of positions){
  const point=nativeIndexPoolAllocate(graph.freePoints,graph.pointSlots);
  // New coordinate storage is overwritten at this allocated ID. No native
  // unwritten coordinate initializer is assigned a gameplay default.
  while(graph.nodePositions.length<graph.pointSlots.length)graph.nodePositions.push(null);graph.nodePositions.length=graph.pointSlots.length;graph.nodePositions[point]=position.map(f);ids.push(point);
  while(graph.pointRecords.length<graph.pointSlots.length)graph.pointRecords.push([-1,-1,-1]);graph.pointRecords.length=graph.pointSlots.length;attachPoint(graph,point);
  if(kind!==null)graph.pointRecords[point][0]=kind;
 }
 while(graph.nodeFirstEncoded.length<graph.pointSlots.length)graph.nodeFirstEncoded.push(-1);graph.nodeFirstEncoded.length=graph.pointSlots.length;
 // The original increments once per call, including an empty batch.
 graph.pointChangeCount=(graph.pointChangeCount+1)>>>0;graph.changeCount=(graph.changeCount+1)>>>0;return ids;
}
// Complete 006113f0 / 00611580. Returned IDs normalize caller output storage;
// JS vector allocation replaces native reserve/resize allocation policy.
export function nativeGraphAddPoints(graph,positions){return addPoints(graph,positions,null);}
export function nativeGraphAddTypedPoints(graph,kind,positions){return addPoints(graph,positions,kind);}
