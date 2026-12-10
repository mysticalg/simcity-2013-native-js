import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeCoreTransportEntry,NativeCoreTransportEntries} from '../src/core-transport-entries.js';
import {createTransactionInventory} from '../src/transactions.js';
const read=file=>JSON.parse(readFileSync(new URL(file,import.meta.url))),fixture=read('./fixtures/native-core-transport-entries.json'),catalog=read('../assets/traffic/core-transport-entries.json'),shapes=read('../assets/rules/car-shape-properties.json');
const keys=Object.keys(shapes.entries).filter(key=>shapes.entries[key].handler?.value?.[0]===0x54abdf8c).sort((a,b)=>parseInt(a.split(':')[1],16)-parseInt(b.split(':')[1],16));
test('438 whole original generic entry constructors/loaders preserve typed defaults, scale, default handler and delivery byte',()=>{assert.equal(fixture.cases.length,438);for(const row of fixture.cases)assert.deepEqual(nativeCoreTransportEntry(row.source),row.expected);});
test('shared core registry preserves all196 Vehicle ordinals and binds the actual non-Vehicle evacuation prototype',()=>{
 const registry=new NativeCoreTransportEntries(catalog,keys);assert.equal(keys.length,196);assert.equal(registry.entryKeys.length,342);assert.deepEqual(registry.entryKeys.slice(0,196),keys);
 for(let i=0;i<196;i++){const original=shapes.entries[keys[i]],actual=registry.definition(i);assert.equal(actual.identity,parseInt(keys[i].split(':')[1],16));assert.equal(actual.maxSpeed,original.maxSpeed.value);assert.equal(actual.speedVariance,original.speedVariance.value);}
 const index=registry.entryIndex(0x2eda920c),entry=registry.definition(index);assert.ok(index>=196);assert.notEqual(entry.handler,0x54abdf8c);assert.deepEqual([entry.maxSpeed,entry.speedVariance],[30,0]);const inventory=createTransactionInventory(registry.transactionDefinitions(0x2eda920c),0x2eda920c);assert.equal(inventory.handler,entry.handler);assert.equal(inventory.bins.bins.size,75);assert.ok([...inventory.bins.bins.values()].every(bin=>bin.amount===0));assert.equal(registry.prototype(index).bins.length,75);
 const restored=new NativeCoreTransportEntries(catalog,keys,registry.snapshot());assert.deepEqual(restored.snapshot(),registry.snapshot());assert.throws(()=>new NativeCoreTransportEntries(catalog,[...keys].reverse(),registry.snapshot()),/registry differs/);
});
