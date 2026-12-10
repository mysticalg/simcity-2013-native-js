import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCompactAndSortCarQueues,nativePrepareCarRoadPrefix} from '../src/car-world-prefix.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-world-prefix.json',import.meta.url)));
const bits=value=>{const b=new DataView(new ArrayBuffer(4));b.setFloat32(0,value,true);return b.getUint32(0,true);};
const row=(id,t=0)=>[bits(t),bits(t),bits(0),bits(0),id>>>0];
test('source735d90 clearing, secondary/public phase order and live-ID gating match192whole native executions',()=>{
 assert.equal(fixture.cases.length,192);for(const[index,entry]of fixture.cases.entries()){
  const r=entry.input,state={primary:r.primary.map(queues=>({queues:queues.map(ids=>ids.map(id=>row(id)))})),secondary:r.secondary.map(queues=>({queues:queues.map(ids=>ids.map(id=>row(id))),pendingPaths:[[3,4,5],[7,8,9]]})),pathProfiles:r.lanes.map((_,styleIndex)=>({styleIndex})),roadStyles:r.lanes.map(laneCount=>({laneCount}))},calls=[],records=new Map();
  for(const pool of['secondary','primary'])for(const[path,road]of state[pool].entries())for(const side of[0,1])for(const[offset,storage]of road.queues[side].entries())records.set(storage[4]+'',offset);
  let cursor={};const locate=(record,path,side)=>{for(const pool of['secondary','primary']){const q=state[pool][path].queues[side];for(let j=0;j<q.length;j++){// View ownership is identified by its next ordered invocation below.
    const key=pool+':'+path+':'+side+':'+j;if(!cursor[key]){cursor[key]=true;return [pool,j];}
  }}throw Error('Unexpected prepass record');};
  // The actual view has no copied storage pointer; prepare discovers ownership
  // in exact traversal order, then occupancy receives that same view object.
  const views=new WeakMap();nativePrepareCarRoadPrefix(state,{
   prepareRoadRecord(record,path,side){const[pool,j]=locate(record,path,side);views.set(record,{pool,j});calls.push(['prepare',pool,path,side,j,record.agentId]);if(r.remove&&j%2===0)record.agentId=-1;},
   prepareRoadOccupancy(record,path,side){const{pool,j}=views.get(record);calls.push(['occupancy',pool,path,side,j,record.agentId]);assert.equal(state.secondary.every(road=>road.pendingPaths.every(values=>values.length===0)),true);},
   prepareRoadHorizons(record,path,side){let pool,j;for(const candidate of['secondary','primary']){const q=state[candidate][path].queues[side];const key=candidate+':'+path+':'+side;const at=cursor['h:'+key]??0;let next=at;while(next<q.length&&(q[next][4]|0)===-1)next++;if(next<q.length){pool=candidate;j=next;cursor['h:'+key]=next+1;break;}}calls.push(['horizon',pool,path,side,j,record.agentId]);},
   preparePreferredLanes(queue,path,side,lanes){calls.push(['preferred','primary',path,side,lanes]);},
  });assert.deepEqual(calls,entry.calls,'native735d90 '+index);
 }
});
test('frame prefix compacts all pools then preserves distinct original public/secondary/private direction order',()=>{
 const primary={queues:[[row(1,.1),row(-1,.9),row(2,.8)],[row(3,.7),row(4,.2)]]},secondary={queues:[[row(5,.1),row(6,.9)],[row(7,.2),row(8,.8)]],pendingPaths:[[99],[98]]},privateRow={queues:[[row(9,.1),row(10,.8)],[row(-1,1),row(11,.6),row(12,.3)]]};
 nativeCompactAndSortCarQueues({primary:[primary],secondary:[secondary]},{sourceStates:new Map([[17,{pathRows:[privateRow]}]])});
 assert.deepEqual(primary.queues.map(q=>q.map(row=>row[4])),[[2,1],[4,3]]);assert.deepEqual(secondary.queues.map(q=>q.map(row=>row[4])),[[6,5],[8,7]]);assert.deepEqual(privateRow.queues.map(q=>q.map(row=>row[4])),[[10,9],[12,11]]);assert.deepEqual(secondary.pendingPaths,[[99],[98]],'clear belongs to later735d90');
});
