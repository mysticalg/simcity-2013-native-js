import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativePrepareCarActor} from '../src/car-actor-preparation.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-actor-initialization.json',import.meta.url)));
function setup(input){
 const common={entryIndex:input.entryIndex,sinkIndex:3},actor={flags:input.flags,backupEntry60:2,resourceBudget:9,controlByte:255,flag5c:4,field16c:-4,field170:-5,reservations:[]},base={attribute34:-9,attribute38:-8,inverse38:-7},flow=[];
 const properties={get(key){flow.push(['property',key]);return input.properties[key]??null;}};
 const providers={
  transactionUnit(id,offset){flow.push(['transaction',id],['unit',id,offset]);return {flags204:input.unitFlags};},
  entryProperties(entry){flow.push(['entryProperties',entry]);return properties;},
  resolveEntry(key){flow.push(['entry',key]);return input.overrideEntry;},
  setSceneEntry(id,entry){flow.push(['scene',id,entry]);},
  getActor(id){flow.push(['actor',id]);return actor;},
  contextForSink(){throw Error('The captured fresh actor has no reservations');},
  reservationCounter(){throw Error('The captured fresh actor has no reservations');},
  notifyRouteChange(){throw Error('The captured fresh actor has no reservations');},
  transactionReference(id){flow.push(['reference',id]);return {slot:id,stamp:0};},
  resolveTransactionReference(ref){flow.push(['resolve',ref.slot]);return input.valid?ref.slot:-1;},
  getBaseActor(id){flow.push(['base',id]);return base;},
  resetBaseActor(value){assert.equal(value,base);flow.push(['reset']);Object.assign(base,{attribute34:0,attribute38:0,inverse38:0});},
  shapeForEntry(entry){return input.shapes[entry];},
  sinkForIndex(index){flow.push(['sink',index]);return {identity:0x9abcdef0,properties};},
  transactionForId(){throw Error('No sink resource Key in captured input');},
  resourceIdentity(){throw Error('No sink resource Key in captured input');},
  registerVisual(...args){flow.push(['visual',...args]);},
  notifySink(...args){flow.push(['notify',...args]);},
 };
 return {common,actor,base,flow,providers};
}
test('full preparation matches 96 original executions with actual attribute, sink and fresh reservation-release routines composed',()=>{
 assert.equal(fixture.preparationCases.length,96);
 for(const [index,row]of fixture.preparationCases.entries()){
  const {common,actor,base,flow,providers}=setup(row.input);
  assert.equal(nativePrepareCarActor(common,7,providers),actor);
  assert.deepEqual({entryIndex:common.entryIndex,actor,base,flow},row.expected,'original preparation '+index);
 }
});
test('appearance restoration clears its backup only after scene dispatch and retains other flags',()=>{
 const row=fixture.preparationCases.find(row=>row.input.flags&0x20000000),{common,actor,providers}=setup(row.input),original=providers.setSceneEntry;
 providers.setSceneEntry=(id,entry)=>{if(entry===2){assert.equal(actor.backupEntry60,2);assert.equal(actor.flags&0x20000000,0);}original(id,entry);};
 nativePrepareCarActor(common,7,providers);
 assert.equal(actor.backupEntry60,-1);assert.equal(actor.flags,2);assert.equal(common.entryIndex,2);
});
test('a missing scene consumer fails before changing appearance or actor state',()=>{
 const {common,actor,providers}=setup(fixture.preparationCases[0].input),before=structuredClone({common,actor});delete providers.setSceneEntry;
 assert.throws(()=>nativePrepareCarActor(common,7,providers),/consumers/);assert.deepEqual({common,actor},before);
});
