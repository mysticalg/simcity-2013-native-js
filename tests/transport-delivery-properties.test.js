import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeTransportInventoryDeliveryByte,nativeTransportDeliveryProperties} from '../src/transport-delivery-properties.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-transport-delivery.json',import.meta.url))),source=JSON.parse(readFileSync('assets/rules/transport-delivery-properties.json'));
test('typed primary/fallback transport inventory selection matches all 144 original instruction-block executions',()=>{
 assert.equal(fixture.cases.length,144);
 for(const [index,row]of fixture.cases.entries()){const calls=[],container=(value,side)=>value===null?null:{get(key){calls.push(['property',side,key]);return value.property;}};const value=nativeTransportInventoryDeliveryByte(container(row.input.primary,'primary'),()=>{calls.push(['fallback']);return container(row.input.fallback,'fallback');});assert.deepEqual({value,calls},row.expected,`native transport inventory ${index}`);}
});
test('the installed generic worker-car definition has established absence in both recovered containers and selects native zero',()=>{
 assert.equal(Object.keys(source.entries).length,342);const entry='40e0c600:66b91bdf';assert.equal(source.entries[entry].simulation.property,null);assert.equal(source.entries[entry].visual.property,null);
 const simulation=nativeTransportDeliveryProperties(source,entry,'simulation'),visual=nativeTransportDeliveryProperties(source,entry,'visual');assert.equal(nativeTransportInventoryDeliveryByte(simulation,()=>visual),0);assert.equal(nativeTransportInventoryDeliveryByte(visual,()=>simulation),0);
 assert.throws(()=>simulation.get(123),/not recovered/);assert.throws(()=>nativeTransportDeliveryProperties(source,'missing','simulation'),/entry required/);
});
