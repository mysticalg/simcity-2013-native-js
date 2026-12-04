import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeRectangleRoadLines,resolveNativeRoadDrawingBasis,nativeRoadConnectionRing,scoreNativeRoadAlignment,nativeRoadNodeDrawingBasis,nativeRoadAlignmentEndpoint,nativeRoadDrawingHitBasis,nativeDrawingRoadWidthGate,nativeDrawingCurvePoint,nativeRoadSearchCandidates,selectNativeRefinedRoadHit,nativeRoadDistanceSeed} from '../src/road-drawing-shapes.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-road-rectangle.json',import.meta.url),'utf8'));
import {nativeRoadDistanceRefinement,nativePreparedRoadSearch} from '../src/road-drawing-shapes.js';
test('prepared road search matches 120 original complete search and refinement executions',()=>{
  const reference=JSON.parse(readFileSync(new URL('./fixtures/native-prepared-road-search.json',import.meta.url),'utf8'));
  assert.equal(reference.cases.length,120);
  for(const [index,row] of reference.cases.entries())assert.deepEqual(nativePreparedRoadSearch(row.records,row.point,row.radius),row.expected,`prepared search case ${index}`);
});
test('original curve-distance refinement matches all 144 native instruction reference results',()=>{
  const reference=JSON.parse(readFileSync(new URL('./fixtures/native-curve-refinement.json',import.meta.url),'utf8'));
  assert.equal(reference.cases.length,144);
  for(const [index,row] of reference.cases.entries())assert.equal(nativeRoadDistanceRefinement(row.controls,row.point,row.initial,row.iterations),row.expected,`native refinement case ${index}`);
  assert.throws(()=>nativeRoadDistanceRefinement([],[],0),/Invalid original/);
  assert.throws(()=>nativeRoadDistanceRefinement(reference.cases[0].controls,[0,0,0],0,-1),/Invalid original/);
});

test('native node adjacency retains endpoint bits and source ordering for closed and terminated rings',()=>{
  const segments=new Map([[0,{nextConnections:[5,-1]}],[2,{nextConnections:[-1,2]}],[1,{nextConnections:[0,-1]}]]);
  assert.deepEqual(nativeRoadConnectionRing([0],segments,0),[0,5,2]);
  segments.get(1).nextConnections[0]=-1;assert.deepEqual(nativeRoadConnectionRing([0],segments,0),[0,5,2]);
  assert.deepEqual(nativeRoadConnectionRing([-1],segments,0),[]);
  segments.get(1).nextConnections[0]=5;assert.throws(()=>nativeRoadConnectionRing([0],segments,0),/different cycle/);
  assert.throws(()=>nativeRoadConnectionRing([6],segments,0),/Missing original/);
});

test('committed road alignment takes priority and preview alignment cannot leak committed path identities',()=>{
  const calls=[],hit={basis:[0,1,0],pathA:42,pathB:81};
  const options={defaultBasis:[1,0,0],queryCommitted:()=>{calls.push('committed');return hit;},queryPreview:()=>{calls.push('preview');return hit;}};
  assert.deepEqual(resolveNativeRoadDrawingBasis(options),hit);assert.deepEqual(calls,['committed']);
  calls.length=0;options.queryCommitted=()=>{calls.push('committed');return null;};
  assert.deepEqual(resolveNativeRoadDrawingBasis(options),{basis:[0,1,0],pathA:-1,pathB:-1});assert.deepEqual(calls,['committed','preview']);
  assert.deepEqual(resolveNativeRoadDrawingBasis({...options,allowPreview:false}),{basis:[1,0,0],pathA:-1,pathB:-1});
  assert.deepEqual(resolveNativeRoadDrawingBasis({...options,queryPreview:()=>null}),{basis:[1,0,0],pathA:-1,pathB:-1});
});

test('rectangle candidate lines match 192 original executions with supplied road-alignment queries',()=>{
  assert.equal(fixture.cases.length,192);
  assert.match(fixture.scope,/supplied boundary hooks/);
  for(const[i,row]of fixture.cases.entries())assert.deepEqual(nativeRectangleRoadLines(row.start,row.end,row.options),row.expected,'original rectangle '+i);
});

test('source fixtures cover four sides, a single road and rejected dimensions at the strict size threshold',()=>{
  const counts=new Set(fixture.cases.map(row=>row.expected.length));assert.deepEqual([...counts].sort(),[0,1,4]);
  assert.ok(fixture.cases.some(row=>row.start[0]===0&&row.end[0]===8&&row.end[1]===8&&row.expected.length===0));
  assert.ok(fixture.cases.some(row=>row.options.constrain&&row.end[0]<0&&row.end[1]>0&&row.expected.length===4));
  assert.ok(fixture.cases.some(row=>row.options.basis[0]!==0&&row.options.basis[1]!==0&&row.expected.length===4));
});

test('the installed UI defines all five drawing modes, their buttons and the straight default independently of cursor labels',()=>{
  const profile=JSON.parse(readFileSync(new URL('../assets/rules/construction-ui.json',import.meta.url),'utf8'));
  assert.equal(profile.command,'RoadDrawType');assert.equal(profile.defaultMode,1);
  assert.equal(profile.source.tgi,'67771f5c:40464200:7ccc548c');assert.match(profile.source.sha256,/^[a-f0-9]{64}$/);
  assert.deepEqual(profile.modes.map(row=>[row.name,row.value]),[['Curvy',0],['Straight',1],['Rectangle',2],['Arc',3],['Circle',4]]);
  assert.equal(new Set(profile.modes.map(row=>row.buttonId)).size,5);
  assert.equal(new Set(profile.modes.map(row=>row.keyTriggerId)).size,5);
});

test('rectangle planning preserves inputs and guards invalid or nonfinite geometry',()=>{
  const row=structuredClone(fixture.cases[0]),before=structuredClone(row);
  nativeRectangleRoadLines(row.start,row.end,row.options);assert.deepEqual(row,before);
  for(const patch of[{minimumExtent:-1},{normalizationEpsilon:-1},{basis:[Infinity,1,0]},{constrain:1}])assert.throws(()=>nativeRectangleRoadLines(row.start,row.end,{...row.options,...patch}),/Invalid original/);
  assert.throws(()=>nativeRectangleRoadLines([0,0],[10,20],{...row.options,basis:[0,0,0],normalizationEpsilon:0}),/Nonfinite/);
});

test('junction alignment scores normalize source tangents and reverse incoming endpoint directions',()=>{
 const rows=[{connection:4,tangent:[4,0,0]},{connection:7,tangent:[2,0,0]},{connection:8,tangent:[0,3,0]},{connection:10,tangent:[4,0,0]}];
 const result=scoreNativeRoadAlignment(rows,[10,0,0],1e-8);
 assert.equal(result.mostAligned,2);assert.equal(result.leastAligned,3);assert.deepEqual(result.scores,[10,-10,0,10]);
 assert.equal(scoreNativeRoadAlignment([...rows].reverse(),[10,0,0],1e-8).mostAligned,5);
 assert.equal(scoreNativeRoadAlignment([{connection:0,tangent:[0,0,3]}],[0,0,5],1e-8).maximum,5);
 assert.throws(()=>scoreNativeRoadAlignment(rows,[Infinity,0,0],1e-8),/Invalid/);
});

test('junction scoring winners and extrema match 120 original instruction executions',()=>{
 const reference=JSON.parse(readFileSync(new URL('./fixtures/native-road-alignment-scoring.json',import.meta.url),'utf8'));
 assert.equal(reference.cases.length,120);
 for(const [i,row] of reference.cases.entries()){
  const {scores,...actual}=scoreNativeRoadAlignment(row.candidates,row.delta,row.epsilon);
  assert.deepEqual(actual,row.expected,'native scoring '+i);
 }
});

test('node alignment composes original endpoint tangents and path identities without normalizing the returned basis',()=>{
 const state={nodeHeads:[0],segments:new Map([[0,{startNode:0,endNode:1,startTangent:0,endTangent:1,pathIndex:0,nextConnections:[3,-1]}],[1,{startNode:2,endNode:0,startTangent:2,endTangent:3,pathIndex:1,nextConnections:[-1,0]}]]),tangents:[[4,0,0],[0,1,0],[0,1,0],[3,0,0]],paths:new Map([[0,{identity:0x13e5fc33}],[1,{identity:0x22a85851}]])};
 const options={defaultBasis:[1,0,0],normalizationEpsilon:1e-8,secondaryThreshold:.1};
 assert.deepEqual(nativeRoadNodeDrawingBasis(state,0,[0,0,0],[10,0,0],options),{basis:[4,0,0],pathA:0x13e5fc33,pathB:0x22a85851});
 assert.deepEqual(nativeRoadNodeDrawingBasis(state,0,[0,0,0],[-10,0,0],options),{basis:[3,0,0],pathA:0x22a85851,pathB:0x13e5fc33});
 state.nodeHeads[0]=-1;assert.deepEqual(nativeRoadNodeDrawingBasis(state,0,[0,0,0],[10,0,0],options),{basis:[1,0,0],pathA:-1,pathB:-1});
});

test('native endpoint alignment requires strict parameter and planar-distance gates',()=>{
 const segment={startNode:0,endNode:1},nodes=[[0,0,0],[100,0,0]],options={minimumParameter:.1,maximumParameter:.9,maximumDistanceSquared:1};
 assert.equal(nativeRoadAlignmentEndpoint([.5,0,90],.05,segment,nodes,options),0);
 assert.equal(nativeRoadAlignmentEndpoint([99.5,0,-90],.95,segment,nodes,options),1);
 for(const [point,t] of [[[1,0,0],.05],[[0,0,0],.1],[[100,0,0],.9],[[50,0,0],.5]])assert.equal(nativeRoadAlignmentEndpoint(point,t,segment,nodes,options),-1);
});

test('road-interior alignment uses the native cubic tangent rather than its endpoint chord',()=>{
 const state={nodes:[[0,0,0],[100,0,10]],tangents:[[100,100,0],[100,-100,20]],segments:new Map([[0,{startNode:0,endNode:1,startTangent:0,endTangent:1,pathIndex:0,nextConnections:[-1,-1]}]]),paths:new Map([[0,{identity:0xf8900236}]]),nodeHeads:[0,1]};
 const options={minimumParameter:.1,maximumParameter:.9,maximumDistanceSquared:1,normalizationEpsilon:1e-8,secondaryThreshold:.1,defaultBasis:[1,0,0]};
 const result=nativeRoadDrawingHitBasis(state,{segmentIndex:0,parameter:.25},[25,19,0],[80,40,0],options);
 assert.equal(result.pathA,0xf8900236);assert.equal(result.pathB,-1);assert.ok(result.basis[1]>40);assert.ok(result.basis[2]>0);
 assert.deepEqual(nativeRoadDrawingHitBasis(state,{segmentIndex:0,parameter:0},[0,0,0],[80,40,0],options),{basis:[100,100,0],pathA:0xf8900236,pathB:-1});
 assert.equal(nativeRoadDrawingHitBasis(state,null,[0,0,0],[80,40,0],options),null);
});

test('original nearest-road width gate includes the half-width boundary and ignores height',()=>{
 assert.equal(nativeDrawingRoadWidthGate([4,0,100],[0,0,-100],8),true);
 assert.equal(nativeDrawingRoadWidthGate([4.001,0,0],[0,0,0],8),false);
 assert.equal(nativeDrawingRoadWidthGate([3,3,0],[0,0,0],8),false);
 assert.equal(nativeDrawingRoadWidthGate([0,0,3],[0,0,4],0),true);
 assert.throws(()=>nativeDrawingRoadWidthGate([0,0,0],[0,0,0],Infinity),/Invalid/);
});

test('drawing query evaluates factored cubic weights in three dimensions without changing controls',()=>{
 const controls=[[0,0,0],[0,8,4],[8,8,8],[8,0,12]],before=structuredClone(controls);
 assert.deepEqual(nativeDrawingCurvePoint(controls,0),controls[0]);assert.deepEqual(nativeDrawingCurvePoint(controls,1),controls[3]);assert.deepEqual(nativeDrawingCurvePoint(controls,.5),[4,6,6]);assert.deepEqual(controls,before);
 assert.throws(()=>nativeDrawingCurvePoint(controls,NaN),/Invalid/);
});

test('factored road-query curve evaluation matches 144 original executions',()=>{
 const reference=JSON.parse(readFileSync(new URL('./fixtures/native-drawing-curve-points.json',import.meta.url),'utf8'));assert.equal(reference.cases.length,144);
 for(const [i,row]of reference.cases.entries())assert.deepEqual(nativeDrawingCurvePoint(row.controls,row.parameter),row.expected,'original drawing point '+i);
});

test('native road search filters active generations and all eight classification mask words in source order',()=>{
 const identities=[0,31,32,127,128,255,256,-1],segments=new Map(identities.map((_,i)=>[i,{pathIndex:i}])),paths=new Map(identities.map((identity,i)=>[i,{identity}])),state={generations:identities.map(()=>2),segments,paths};
 assert.deepEqual(nativeRoadSearchCandidates(state,Array(8).fill(0)),[0,1,2,3,4,5,6]);
 const mask=Array(8).fill(0);for(const value of [31,32,127,128,255])mask[value>>>5]=(mask[value>>>5]|(1<<(value&31)))>>>0;
 assert.deepEqual(nativeRoadSearchCandidates(state,mask),[1,2,3,4,5]);state.generations[2]=3;
 assert.deepEqual(nativeRoadSearchCandidates(state,mask),[1,3,4,5]);
});

test('road classification filtering matches 80 original instruction runs',()=>{
 const reference=JSON.parse(readFileSync(new URL('./fixtures/native-road-search-filter.json',import.meta.url),'utf8'));assert.equal(reference.cases.length,80);
 for(const [i,row]of reference.cases.entries()){
  const state={generations:row.generations,segments:new Map(row.identities.map((_,index)=>[index,{pathIndex:index}])),paths:new Map(row.identities.map((identity,index)=>[index,{identity}]))};
  assert.deepEqual(nativeRoadSearchCandidates(state,row.mask),row.expected,'original road filter '+i);
 }
});

test('refined road hits preserve first ties, strict radius and source parameter intervals',()=>{
 const a={segmentIndex:9,parameter:.5,distanceSquared:4,range:[.25,.5]},b={segmentIndex:2,parameter:.75,distanceSquared:4,range:[0,1]};
 assert.equal(selectNativeRefinedRoadHit([a,b],2),null);
 assert.deepEqual(selectNativeRefinedRoadHit([a,b],3),{segmentIndex:9,parameter:.375,distanceSquared:4});
 assert.equal(selectNativeRefinedRoadHit([b,a],3).segmentIndex,2);
 assert.deepEqual(selectNativeRefinedRoadHit([a,{...b,distanceSquared:1}],3),{segmentIndex:2,parameter:.75,distanceSquared:1});
 assert.equal(selectNativeRefinedRoadHit([],3),null);
});

test('original distance refinement starts with a clamped three-dimensional chord projection',()=>{
 const curve=[[0,0,0],[0,100,0],[100,100,100],[100,0,100]];
 assert.equal(nativeRoadDistanceSeed(curve,[50,200,50]),.5);
 assert.equal(nativeRoadDistanceSeed(curve,[-20,0,-20]),0);
 assert.equal(nativeRoadDistanceSeed(curve,[120,0,120]),1);
 assert.equal(nativeRoadDistanceSeed(Array.from({length:4},()=>[1,2,3]),[20,30,40]),0);
 assert.throws(()=>nativeRoadDistanceSeed(curve,[NaN,0,0]),/Invalid/);
});
