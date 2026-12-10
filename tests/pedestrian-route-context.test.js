import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativePedestrianRouteContextConstruct,nativeConfigurePedestrianRouteContext,nativeResizePedestrianRouteTables} from '../src/pedestrian-route-context.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-pedestrian-route-context.json',import.meta.url)));
function snapshot(state){const costs=state.nodeCosts.map(row=>[row.priority,row.index,row.value,row.desired]);if(costs.length)assert.ok(costs.every(row=>JSON.stringify(row)===JSON.stringify(costs[0])));return{configuration:{...state.configuration},totalCount:state.totalCount,field34:state.field34,randomWord68:state.randomWord68,allowedKinds:[...state.allowedKinds],nodeCount:costs.length,nodeRecord:costs[0]??null,pathCount:state.pathTargets.length,targetRadius84:state.targetRadius84,controlByte7c:state.controlByte7c,scale80:state.scale80,sourceRevisionBase:state.sourceRevisionBase,sourceRevision:state.sourceRevision,sourceLimits:[...state.sourceLimits],sourceCount:state.sourceCount};}
test('96 whole original walker point-context constructors/configurations and graph resizes preserve native record defaults and typed values',()=>{
 assert.equal(fixture.cases.length,96);
 for(const row of fixture.cases){const state=nativePedestrianRouteContextConstruct(),weights=[[1],[2]],graph={pointSlots:Array(row.nodes).fill(0),pathSlots:Array(row.paths).fill(0)};assert.deepEqual(snapshot(state),row.constructor);assert.equal(state.heap.records,state.nodeCosts);
  const properties=row.properties===null?null:{get:identity=>row.properties[identity.toString(16).padStart(8,'0')]??null};nativeConfigurePedestrianRouteContext(state,{graph,pathWeights:weights,allowedKinds:row.allowedKinds},properties);assert.deepEqual(snapshot(state),row.configured);assert.equal(state.graph,graph);assert.equal(state.pathWeights[0],weights[0]);assert.equal(state.pathWeights[1],weights[1]);
  nativeResizePedestrianRouteTables(state,graph);assert.deepEqual(snapshot(state),row.resized);assert.ok(state.pathTargets.every(row=>Array.isArray(row.records)&&row.records.length===0&&row.count===0),'The native path owner starts with count0 and an empty vector; its unrelated trailing word is not read');
 }
});
