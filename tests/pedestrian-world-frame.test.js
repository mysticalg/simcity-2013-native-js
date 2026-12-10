import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativePedestrianWorldFrame} from '../src/pedestrian-world-frame.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-pedestrian-world-frame.json',import.meta.url)));

test('96 complete original walker frames match budget gates, source revisions, motion/pose order and queued notifications',()=>{
 assert.equal(fixture.cases.length,96);
 for(const {input,expected}of fixture.cases){
  const state={...structuredClone(input),mode228:input.optionalEnabled?1:0},events=[];
  for(const [name,owner]of [['bindingA',0],['bindingB',1]])
   if(state[name])state[name].revisionOwner=state[name].revisionOwner?owner:null;
  let notified=0;
  const phase=(address,argument)=>{
   events.push(argument===undefined?[address]:[address,argument]);
  };
  nativePedestrianWorldFrame(state,input.delta,{
   measureFrame(){events.push(['measureFrame',input.frameSeconds]);return input.frameSeconds;},
   measureWork(){events.push(['measureWork',input.workSeconds]);return input.workSeconds;},
   bindingRevision(owner){events.push(['revision',owner]);return input[owner?'bindingB':'bindingA'].revision;},
   refreshBindingA:()=>phase('00739990'),refreshBindingB:()=>phase('00739c10'),
   phase736a90:budget=>{phase('00736a90',budget);if(input.phaseMode228!==null)state.mode228=input.phaseMode228;},
   phase739c80:budget=>phase('00739c80',budget),
   phase7444a0:()=>phase('007444a0'),phase747820:budget=>phase('00747820',budget),
   phase7478e0:()=>phase('007478e0'),phase7490e0:()=>phase('007490e0'),
   move74e690:delta=>phase('0074e690',delta),commitPrivatePoses:()=>phase('007430a0'),
   move74ee20:delta=>phase('0074ee20',delta),
   notifyActor(identity){events.push(['notify',identity]);notified++;if(input.appendNotification&&notified===1)state.notificationIds.push(99);},
  });
  assert.deepEqual(events,expected.events);
  assert.equal(state.notificationIds.length,expected.pendingCount);
  assert.equal(state.previousWorkSeconds,expected.previousWorkSeconds);
  assert.equal(state.mode228,expected.mode228);
 }
});

test('missing world phase owners retain existing walker notifications',()=>{
 const state={...structuredClone(fixture.cases[1].input),mode228:0,notificationIds:[7]};
 const before=structuredClone(state);
 assert.throws(()=>nativePedestrianWorldFrame(state,.1,{}),/phase owners/);
 assert.deepEqual(state,before);
});
