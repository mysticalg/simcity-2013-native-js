import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarRoadJunctionClear} from '../src/car-junction-clearance.js';
import {nativeCarNodeConnectionKind} from '../src/car-road-clearance.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-junction-clearance.json',import.meta.url)));
test('512 whole original junction-admission queries retain crossing conflicts, downstream queue space and stopped-car limits',()=>{
 assert.equal(fixture.cases.length,512);let clear=0,blocked=0;
 for(const[index,row]of fixture.cases.entries()){
  const r=structuredClone(row.input),actors=[],nodes=[],queries=[],connection=new Map(Object.entries(r.connections).map(([id,value])=>[Number(id),value]));
  const state={roadGraph:r.graph,distance2a4:r.distance2a4,primary:r.primary.map((queues,i)=>({queues,samples:r.samples[i]})),secondary:r.secondary.map(queues=>({queues})),laneIntervals:r.intervals},actor=r.actors['7'];actor.reservations=r.reservations;
  const p={getOrCreateActor(id){actors.push(id);return r.actors[id];},hasNodeRecord(node){nodes.push(node);return connection.has(node);},connectionKind(node,path){nodes.push(node);return nativeCarNodeConnectionKind(connection,node,path);},cachedPath(actor,id,index){queries.push(['cache',id,index]);const rows=r.caches[id];return rows[index]??rows.at(-1);},laneAtCachedPath(actor,id,index){queries.push(['lane',id,index]);const rows=r.lanes[id];return rows[index]??rows.at(-1);}};
  const result=nativeCarRoadJunctionClear(state,{agentId:7},actor,r.path,r.direction,p);
  assert.deepEqual({result,actors,nodes,queries},row.expected,'whole original junction clearance '+index);if(result)clear++;else blocked++;
 }
 assert.ok(clear>0);assert.ok(blocked>0);
});
