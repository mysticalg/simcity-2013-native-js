import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeGraphConstruct} from '../src/graph-construction.js';
import {nativeGraphAddPoints} from '../src/graph-point-creation.js';
import {nativeGraphAddPolyline} from '../src/graph-polyline-creation.js';
import {nativeRoadManagerBoundaryProjection,nativeConstructPedestrianRoadProfile,nativeRefreshPedestrianRoadEndpoint,nativePedestrianRoadProfiles} from '../src/pedestrian-road-profiles.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-pedestrian-road-profiles.json',import.meta.url))),f=Math.fround;
const near=(a,b,label)=>assert.ok(Math.abs(a-b)<=Math.max(2e-5,Math.abs(b)*2e-6),label+': '+a+' != '+b);
test('actual6cdb40 fresh row initializes the sample/vector/bound words and preserves unwritten allocator storage',()=>{
 assert.deepEqual(fixture.fresh.slice(0,13),Array(13).fill(0));assert.equal(fixture.fresh[13],0xcccccccc);
 assert.deepEqual(fixture.fresh.slice(14),[0,0x3f800000,0,0,0x3f800000,0x3f800000]);
});
test('complete original6c9460/6c83e0 boundary projections match512 native executions',()=>{
 assert.equal(fixture.projections.length,512);
 for(const[i,row]of fixture.projections.entries())near(nativeRoadManagerBoundaryProjection(row.controls,row.point),row.expected,'projection'+i);
});
function owner(row){
 const graph=nativeGraphConstruct(),points=nativeGraphAddPoints(graph,[[0,0,0],[60,0,0],[0,40,0],[0,-40,0],[0,0,40],[0,0,-40]]);
 const path=nativeGraphAddPolyline(graph,0,points.slice(0,2)).paths[0];
 const endpoint=row.endpoint,node=graph.paths[path].nodes[endpoint];
 for(let i=1;i<row.incidentCount;i++)nativeGraphAddPolyline(graph,i,[node,points[i+1]]);
 //Retain the source endpoint incidence count independently of constructed
 //boundary geometry. A one-arm node is a reached source branch too.
 const record={records:[{encoded:path*2+endpoint}],slotRecordIndices:[0,1,2,3],inner:[row.boundary[1],row.boundary[1],row.boundary[1],row.boundary[0]]};
 graph.nodePositions[0]=row.controls[0];graph.nodePositions[1]=row.controls[3];
 for(let i=0;i<2;i++)graph.tangents[graph.paths[path].tangents[i]]=row.controls[i?3:0].map((n,axis)=>i?f((n-row.controls[2][axis])*3):f((row.controls[1][axis]-n)*3));
 if(row.deletedPoint)graph.pointSlots[node]|=1;
 if(!row.hasBoundary)record.slotRecordIndices=[1,1,1,1];
 return{graph,nodes:new Map(row.hasNode?[[node,record]]:[]),graphChangeCount:graph.changeCount};
}
test('original80byte endpoint limits and15unit fallback match384 whole source compositions',()=>{
 assert.equal(fixture.cases.length,384);
 for(const[i,{input:row,expected}]of fixture.cases.entries()){
  const profile=nativeConstructPedestrianRoadProfile(row.samples),manager=owner(row);
  //A graph endpoint always has its current path; use the native meaningful
  //zero/one-arm equivalence when the controlled query reported zero.
  nativeRefreshPedestrianRoadEndpoint(manager,0,row.endpoint,profile,{missingBoundaryParameter:row.missingBoundaryParameter});
  profile.slice(14).forEach((n,j)=>near(n,expected[j],'endpoint'+i+'/'+j));
 }
});
test('current road manager produces live profile lengths without synthetic public endpoints',()=>{
 const row=fixture.cases.find(r=>!r.input.hasNode).input,manager=owner(row),profiles=nativePedestrianRoadProfiles(manager,{missingBoundaryParameter:row.missingBoundaryParameter});
 assert.equal(profiles.length,manager.graph.pathSlots.length);assert.equal(profiles[0].length,20);assert.equal(profiles[0][9]>0,true);
 assert.deepEqual(profiles[0].slice(14),[0,1,0,0,1,1]);
 assert.throws(()=>nativePedestrianRoadProfiles({...manager,graphChangeCount:-1},{missingBoundaryParameter:-1}),/Current original/);
});
