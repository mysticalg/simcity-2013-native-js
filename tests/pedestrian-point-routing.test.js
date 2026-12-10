import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativeRegisterPedestrianRouteTarget,nativeRemovePedestrianRouteTarget,nativeRefreshPedestrianPointCost,nativePropagatePedestrianPointCost,nativeProcessPedestrianPointCosts}from'../src/pedestrian-point-routing.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-pedestrian-point-routing.json',import.meta.url)));
test('160 whole original POINT target and heap propagation compositions retain exact endpoint costs, counts, record order and queue state',()=>{
 assert.equal(fixture.cases.length,160);let positive=0,removed=0,finite=0;
 for(const[index,row]of fixture.cases.entries()){
  const s=structuredClone(row.initial);s.heap={records:s.nodeCosts,entries:s.queue};delete s.queue;
  for(const[step,c]of row.commands.entries()){
   if(c.type==='add')nativeRegisterPedestrianRouteTarget(s,c.path,c.parameter,c.key,c.amount);
   else if(c.type==='remove'){nativeRemovePedestrianRouteTarget(s,c.path,c.key,c.amount);removed++;}
   else if(c.type==='refresh')nativeRefreshPedestrianPointCost(s,c.node);
   else if(c.type==='propagate')nativePropagatePedestrianPointCost(s,c.node);
   else nativeProcessPedestrianPointCosts(s,c.budget);
   const actual={nodeCosts:s.nodeCosts,pathTargets:s.pathTargets,totalCount:s.totalCount,field34:s.field34,queue:s.heap.entries};assert.deepEqual(actual,row.expected[step],`native point context ${index}, source call ${step}`);
   if(s.totalCount>0)positive++;finite+=s.nodeCosts.filter(cost=>cost.value<Math.fround(3.4028234663852886e38)).length;
  }
 }
 assert.ok(positive>0&&removed>0&&finite>0,'Source-backed targets produce reachable point costs and removal cases');
});
