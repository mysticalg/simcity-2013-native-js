import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarPrepareStoppedTurn} from '../src/car-stopped-turn.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-car-stopped-turn.json',import.meta.url)));
test('source stopped-turn preparation, stored-cache scan and entry-kind writes match 256 original executions',()=>{
 for(const [index,row]of source.cases.entries()){
  const value=structuredClone(row.input),actor=value.actor,calls=[],nodes=new class extends Map{has(node){calls.push(['node',node]);return super.has(node);}}(value.registeredNodes.map(node=>[node,{}]));
  const state={roadGraph:{paths:value.paths},laneIntervals:value.intervals,junctionTickets:{value:value.ticket}};
  const p={routeGeometry:{nodes},cachedPath(a,id,index){assert.equal(a,actor);assert.equal(id,7);calls.push(['cache',index]);return a.rows[index][0];},initializeRoute(a,common,record,path,direction,flag){calls.push(['initialize',path,direction,flag]);a.rows=structuredClone(value.initializedRows);},laneAtCachedPath(a,id,index){calls.push(['lane',index]);return value.lane;},junctionKind(node,path){calls.push(['kind',node,path]);return value.kind;},requestJunctionSignal(node,path){calls.push(['request',node,path]);},buildNodeCurve(path,direction,next,side){calls.push(['curve',path,direction,next,side]);return value.newCurve;}};
  nativeCarPrepareStoppedTurn(state,actor,{}, {agentId:7},p);
  assert.deepEqual({flags:actor.flags,currentSpeed:actor.currentSpeed,field17c:actor.field17c,field1ce:actor.field1ce,rows:actor.rows,curve:actor.curve,curveSamples:actor.curveSamples},row.expected,'source stopped turn '+index);
  assert.equal(state.junctionTickets.value,row.ticket);assert.deepEqual(calls,row.calls,'source interface order '+index);
 }
});
