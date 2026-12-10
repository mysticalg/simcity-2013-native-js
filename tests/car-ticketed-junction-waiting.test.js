import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarWaitTicketedJunction} from '../src/car-junction-waiting.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-car-ticketed-waiting.json',import.meta.url)));
test('ticketed stop waiting, renewed tickets and opposing-path tests match 256 native phases',()=>{
 for(const [index,row]of source.cases.entries()){
  const value=structuredClone(row.input),actor=value.actor,calls=[],outputs={nextParameter:0,overflow:0,removeOld:false,queueIdentity:-1};let count=0;
  const nodes=new class extends Map{
   has(node){calls.push(['node',node]);return super.has(node);}
   get(node){calls.push(['occupancy',1,node,actor.rows[count++][0]>>1]);return super.get(node);}
  }(value.registeredNodes.map(node=>[node,{records:value.paths.map((path,id)=>({encoded:id*2})),controlCounts:Array.from({length:4},()=>[0,0,0])}]));
  const state={roadGraph:{paths:value.paths},primary:value.lengths.map(length=>({samples:Array.from({length:10},(_,i)=>Math.fround(length*(i+1)/10))})),laneIntervals:value.intervals,junctionTickets:{value:value.ticket}};
  const p={routeGeometry:{nodes},cachedPath(a,id,index){calls.push(['cache',index]);return a.rows[index][0];},junctionKind(node,path){calls.push(['kind',node,path]);return value.kind;},oppositeJunctionKind(node,path){calls.push(['opposite',node,path]);return value.oppositeKind;},pairedJunctionPath(node,path){calls.push(['paired',node,path]);return value.paired;},roadJunctionClear(record,actor,path,direction){calls.push(['clear',path,direction]);return value.clear;},junctionCanProceed(record,actor,path,direction){calls.push(['priority',path,direction]);return value.priority;},laneAtCachedPath(a,id,index){calls.push(['lane',index]);return value.lane;},crossRoadBlocker(id,path,direction,lane,distance,remaining,fromSelf){calls.push(['blocker',id,path,direction,lane,distance,fromSelf]);return value.blocker;},requestJunctionSignal(node,path){calls.push(['request',node,path]);},buildNodeCurve(path,direction,next,side){calls.push(['curve',path,direction,next,side]);return value.newCurve;},enterJunctionCurve(payload,path,direction,overflow){calls.push(['enter',path,direction,overflow]);Object.assign(payload.outputs,{nextParameter:value.entry.parameter,removeOld:value.entry.removeOld,queueIdentity:value.entry.queueIdentity});}};
  nativeCarWaitTicketedJunction(state,{actor,record:{agentId:7,previousParameter:value.parameter},common:{},outputs},value.path,value.direction,p);
  assert.deepEqual({flags:actor.flags,currentSpeed:actor.currentSpeed,field17c:actor.field17c,field1ce:actor.field1ce,rows:actor.rows,curve:actor.curve,curveSamples:actor.curveSamples,field1c8:actor.field1c8,field1ca:actor.field1ca,outputs},row.expected,'source ticketed wait '+index);
  assert.equal(state.junctionTickets.value,row.ticket);assert.deepEqual(calls,row.calls,'source ticketed interface order '+index);
 }
});
