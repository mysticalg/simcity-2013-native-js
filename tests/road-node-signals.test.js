import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeInitializeRoadNodeSignals,nativeAdvanceRoadSignals,nativeRequestRoadSignalPhase} from '../src/road-node-signals.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-road-node-signals.json',import.meta.url))),catalogue=JSON.parse(readFileSync(new URL('../assets/traffic/road-node-properties.json',import.meta.url)));
test('actual signal phase initialization matches84 whole installed006CA0D0 executions',()=>{
 for(const[index,row]of fixture.initializations.entries()){
  const r=row.input,original=row.classification,records=original.paths.map((path,i)=>({encoded:path.encoded,kind:r.identities.indexOf(r.identities[i])})),record={records,throughPairs:original.throughPairs,connectionKinds:original.connectionKinds};
  const definitions={get:kind=>({identity:r.identities[kind]})},configuration={get:key=>catalogue.configuration.properties[key.toString(16).padStart(8,'0')]??null};
  assert.deepEqual(nativeInitializeRoadNodeSignals(record,definitions,configuration),row.expected,'whole source phase initialization '+index);
 }
});
test('768 complete006C65B0 updates preserve source timer transitions, demand bytes and host frame-word gates',()=>{
 assert.equal(fixture.updates.length,768);
 for(const[index,row]of fixture.updates.entries()){
  const r=structuredClone(row.input),record={signalPhases:r.phases},manager={nodes:new Map([[0,record]]),signalState:r.manager};nativeAdvanceRoadSignals(manager,r.delta,{frameWord:r.frameWord});
  assert.deepEqual({phases:record.signalPhases,manager:manager.signalState},row.expected,'whole source signal update '+index);
 }
});
test('source request writes only the first matching phase byteAC and leaves the opposite phase intact',()=>{
 assert.equal(fixture.requests.length,128);
 for(const[index,row]of fixture.requests.entries()){
  const r=structuredClone(row.input),manager={nodes:new Map(r.present?[[0,{signalPhases:r.phases}]]:[])};nativeRequestRoadSignalPhase(manager,0,r.path);assert.deepEqual(r.phases.map(phase=>phase.flags),row.expected,'whole source signal request '+index);
 }
});
