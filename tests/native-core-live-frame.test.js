import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NativeCitizenRuntime} from '../src/native-citizen-runtime-factory.js';
import {nativeCorePeriodsFromClock} from '../src/native-core-periods.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-core-live-frame.json',import.meta.url)));
const clock=JSON.parse(readFileSync(new URL('../assets/rules/clock.json',import.meta.url)));
test('543 whole original live frames retain handler-before-Unit order, Float tick fraction and exact period arrays',()=>{
 let compared=0;
 for(const row of fixture.cases){
  const runtime=Object.create(NativeCitizenRuntime.prototype),trace=[];
  runtime.assets={clock};runtime.pendingCommands=[];runtime.journal=[];
  runtime.core={busy:0,unitEventRefreshPending:false,transportFrameActive:false,word17a0:row.initial.tick,remainder:row.initial.fraction,periods:nativeCorePeriodsFromClock(clock)};
  runtime.core.periods.fractions=[...row.initial.fractions];runtime.core.periods.cycles=[...row.initial.cycles];
  //Unit/transport bodies are the same explicit interfaces as the original
  //wrapper fixture. The native Float accumulator and periods execute intact.
  runtime.transport={dispatch:()=>trace.push(['dispatch']),advanceTick:delta=>trace.push(['handler',delta,runtime.core.word17a0,runtime.core.remainder,Number(runtime.core.transportFrameActive)])};
  runtime.periodic={processAll:()=>0,collect:()=>{trace.push(['collect',runtime.core.word17a0]);return 0;}};
  for(const step of row.steps){
   trace.length=0;const before=runtime.core.word17a0,result=runtime.advanceFrame(step.delta);
   assert.deepEqual(trace,step.trace,`original outer frame order ${compared}`);
   assert.equal(runtime.core.word17a0,step.tick,`original whole ticks ${compared}`);
   assert.equal(result.ticks,(step.tick-before)>>>0);
   assert.equal(result.fraction,step.fraction,`original Float remainder ${compared}`);
   assert.deepEqual(runtime.core.periods.fractions,step.fractions,`original fractions ${compared}`);
   assert.deepEqual(runtime.core.periods.cycles,step.cycles,`original cycles ${compared}`);
   assert.equal(runtime.core.transportFrameActive,false);
   compared++;
  }
 }
 assert.equal(compared,543);
});
