import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeDetermineCarPreferredLane} from '../src/car-route-preferred-lane.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-route-preferred-lane.json',import.meta.url)));
test('desired-lane route transitions match1280whole native executions, both masks, reservation sides and signed byte stores',()=>{
 assert.equal(fixture.cases.length,1280);for(const[index,row]of fixture.cases.entries()){
  const r=row.input,styles=Array(257).fill(null);for(const[key,laneCount]of Object.entries(r.laneCounts))styles[Number(key)]={laneCount};
  const state={pathProfiles:r.profiles.map(styleIndex=>({styleIndex})),roadStyles:styles,pathStates:r.flags.map(flags=>({flags})),excludedKinds:r.excluded,preferredExcludedKinds:r.preferredExcluded},actor={rows:r.rows,reservations:r.reservations,laneBytes:[0,0,r.lane],field1d3:r.field1d3,controlByte:r.controlByte},calls=[];
  const result=nativeDetermineCarPreferredLane(state,actor,{pathLanePreferenceFlag:(path,side)=>{calls.push(['flag',path,side]);return r.laneFlags[path][side];}});assert.deepEqual({result,field1d3:actor.field1d3,calls},row.expected,'native7227d0 '+index);
 }
});
