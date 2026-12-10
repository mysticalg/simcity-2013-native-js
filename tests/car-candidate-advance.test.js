import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeAdvanceCarCandidate} from '../src/car-candidate-advance.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-candidate-advance.json',import.meta.url)));
test('candidate competition, refresh/sweep gating and chosen sink match384whole native calls',()=>{
 assert.equal(fixture.cases.length,384);for(const[index,row]of fixture.cases.entries()){
  const r=row.input,calls=[],contexts=r.contexts.map(entry=>entry===null?null:{searching105:entry.searching,routeState:{costRecords:[0,1].map(()=>Array.from({length:4},()=>({value:entry.value})))}}),actor={candidateIndex58:r.candidateIndex},common={entryIndex:0,sinkIndex:r.sinkIndex,candidates:r.candidates};
  const p={contextForSink:(sink,flag)=>{calls.push(['context',sink,flag]);return contexts[r.candidates.indexOf(sink)];},refreshContext:context=>{const j=contexts.indexOf(context);calls.push(['refresh',j,context.searching105]);context.routeState.costRecords[r.direction][r.path].value=r.contexts[j].afterRefresh;},sweepContext:(context,budget)=>calls.push(['sweep',contexts.indexOf(context),budget,context.searching105])};
  nativeAdvanceCarCandidate({shapes:[{competition38:r.competition}]},actor,r.path,r.direction,common,p);assert.deepEqual({candidateIndex:actor.candidateIndex58,sinkIndex:common.sinkIndex,contexts:contexts.map(value=>value===null?null:{value:value.routeState.costRecords[r.direction][r.path].value,searching:value.searching105}),calls},row.expected,'native71ec50 '+index);
 }
});
