import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarSpecialCurveStop} from '../src/car-special-curve-stop.js';
import {nativeCarNodeConnectionKind} from '../src/car-road-clearance.js';
import {nativeCarPairedJunctionPath} from '../src/car-junction-waiting.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-special-curve-stop.json',import.meta.url)));
test('640 whole72F9C0 calls preserve clearance, pairing, rear blockage and pending-path decisions in original order',()=>{
 assert.equal(fixture.cases.length,640);let stop=0,go=0;
 for(const[index,row]of fixture.cases.entries()){
  const r=structuredClone(row.input),calls=[],actor={},record={agentId:7},connections=new Map(Object.entries(r.connections).map(([id,rows])=>[Number(id),rows]));
  const geometry={nodeConnections:connections,nodes:new Map([...connections].map(([node,rows])=>[node,{records:rows.map(row=>({encoded:row.encodedPath})),throughPairs:r.pairs}]))};
  const state={roadGraph:r.graph,primary:r.samples.map(samples=>({samples})),secondary:r.pending.map(pendingPaths=>({pendingPaths})),pathProfiles:r.laneCounts.map((_,styleIndex)=>({styleIndex})),roadStyles:r.laneCounts.map(laneCount=>({laneCount}))};
  const p={routeGeometry:geometry,roadJunctionClear(rec,a,path,side){assert.equal(rec,record);assert.equal(a,actor);calls.push(['clear',path,side]);return r.clear;},
   junctionKind(node,path){calls.push(['kind',node,path]);return nativeCarNodeConnectionKind(connections,node,path);},
   cachedPath(a,id,offset){assert.equal(a,actor);calls.push(['cache',id,offset]);return r.cached;},
   pairedJunctionPath(node,path){calls.push(['paired',node,path]);return nativeCarPairedJunctionPath(geometry,node,path);},
   transitionByte(node,from,to){calls.push(['transition',node,from,to]);return r.transition;},
   laneAtCachedPath(a,id,offset){assert.equal(a,actor);calls.push(['lane',id,offset]);return r.lane;},
   crossRoadBlocker(id,path,side,lane,distance,budget,fromSelf){calls.push(['blocker',id,path,side,lane,distance,budget.value,fromSelf]);return r.blocker;},
  };
  const result=nativeCarSpecialCurveStop(state,record,actor,r.path,r.direction,r.index,p);
  assert.deepEqual({result,calls},row.expected,'original special stop '+index);if(result)stop++;else go++;
 }
 assert.ok(stop>0);assert.ok(go>0);
});
