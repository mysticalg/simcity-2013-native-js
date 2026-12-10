import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCarRefreshStoppedRoute} from '../src/car-stopped-route-refresh.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-stopped-route-refresh.json',import.meta.url)));
test('stopped route refresh matches240 original record prefixes and source callback order',()=>{
 for(const row of fixture.cases){
  const r=row.input,actor={flags:r.flags,stopCountdown:r.timer,reservations:Array.from({length:r.reservations},()=>({}))},common={},record={},calls=[['actor',7]];
  nativeCarRefreshStoppedRoute(actor,common,record,r.path,r.direction,{
   exitSpecial(a,c){assert.equal(a,actor);assert.equal(c,common);assert.equal(a.stopCountdown,5);calls.push(['release']);a.reservations.length=0;},
   initRoute(a,c,rec,path,direction,flag){assert.equal(a,actor);assert.equal(c,common);assert.equal(rec,record);assert.equal(a.stopCountdown,5);calls.push(['initialize',path,direction,flag]);return false;},
  });
  assert.deepEqual({timer:actor.stopCountdown,reservations:actor.reservations.length,calls},row.expected,JSON.stringify(r));
 }
});
test('unsupported stopped route consumers fail before the actor is changed',()=>{
 const actor={flags:0,stopCountdown:0,reservations:[{}]},before=structuredClone(actor);
 assert.throws(()=>nativeCarRefreshStoppedRoute(actor,{}, {},0,0,{}),/owners required/);assert.deepEqual(actor,before);
});
