import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dispatchNativeUnitEvent,dispatchNativeCreationEvents} from '../src/native-unit-event-dispatch.js';
const reference=JSON.parse(readFileSync(new URL('./fixtures/native-unit-event-dispatch.json',import.meta.url)));
test('ordered unit events match 55 complete original event-dispatch executions',()=>{
 assert.equal(reference.cases.length,55);
 for(const row of reference.cases){
  let stamp=17,index=0;const registrations=row.actions.map((_,i)=>({rule:(i+20).toString(16).padStart(8,'0')}));
  const result=dispatchNativeUnitEvent(registrations,{boundTransaction:null,readStamp:()=>stamp,runRule:()=>{const action=row.actions[index++];if(action.changeStamp)stamp++;return action.valid;}});
  assert.deepEqual(result.trace.map(id=>parseInt(id,16)),row.order);assert.equal(result.ok,row.ok);
 }
});
test('original fresh creation dispatches slot zero before slot one and retains -3 on an invalid reference',()=>{
 for(const row of reference.creationCases){
  const calls=[],profile={canCreateRegistrations:[{rule:'00000000'}],registrations:[{rule:'00000001'}]};
  const result=dispatchNativeCreationEvents(profile,{unitId:5,boundTransaction:null,readStamp:()=>17,runRule:id=>{const slot=parseInt(id,16);calls.push(slot);return row.statuses[slot];}});
  assert.deepEqual(calls,row.slots);assert.equal(result.result,row.result);assert.equal(result.ok,row.result===5);
 }
});
test('unknown rule execution or transaction cleanup cannot be silently skipped',()=>{
 const rows=[{rule:'12345678'}],context={boundTransaction:null,readStamp:()=>17,runRule:()=>{throw Error('Original map action unavailable');}};
 assert.throws(()=>dispatchNativeUnitEvent(rows,context),/Original map action unavailable/);
 assert.throws(()=>dispatchNativeUnitEvent(rows,{...context,boundTransaction:0}),/transaction cleanup/);
 assert.throws(()=>dispatchNativeUnitEvent(rows,{...context,runRule:()=>({ok:true})}),/reference validity/);
});
