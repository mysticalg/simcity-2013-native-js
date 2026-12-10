import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeSelectTransportEntry,nativeTransportEntryRows,nativeTransportEntrySelector} from '../src/transport-entry-selection.js';
const read=file=>JSON.parse(readFileSync(new URL(file,import.meta.url))),fixture=read('./fixtures/native-transport-entry-selection.json');
test('192 whole original equal-range, unsigned64 selection and seed updates',()=>{assert.equal(fixture.cases.length,192);for(const row of fixture.cases){const random={word:row.seed},entry=nativeSelectTransportEntry(row.rows,row.identity,random);assert.deepEqual({entry,seed:random.word},row.expected);}});
test('source lower-bound insertion retains duplicate alias order and missing subset is an explicit boundary',()=>{
 const aliases=keys=>({type:32,flags:16,value:keys.map(id=>[id,0,0])}),catalog={role:'original-transport-entry-aliases',entries:{first:{identity:1,aliases:aliases([9,9])},second:{identity:2,aliases:aliases([9])},third:{identity:3,aliases:null}}};
 assert.deepEqual(nativeTransportEntryRows(catalog,['first','second']),[{identity:1,entry:0},{identity:2,entry:1},{identity:9,entry:1},{identity:9,entry:0},{identity:9,entry:0}]);const select=nativeTransportEntrySelector(catalog,['first','second']);assert.equal(select(9,{word:0}),1);assert.throws(()=>select(3,{word:1}),/outside the registered handler subset/);
});
test('all three installed construction identities select their actual registered Vehicle entries and advance seed',()=>{
 const catalog=read('../assets/traffic/transport-entry-aliases.json'),shapes=read('../assets/rules/car-shape-properties.json'),keys=Object.keys(shapes.entries).filter(key=>shapes.entries[key].handler?.value?.[0]===0x54abdf8c).sort((a,b)=>parseInt(a.split(':')[1],16)-parseInt(b.split(':')[1],16)),select=nativeTransportEntrySelector(catalog,keys);
 for(const identity of [0x87aa975c,0x87aa975d,0x87aa975e])for(const seed of [0,1,0xffffffff]){const random={word:seed},entry=select(identity,random);assert.equal(parseInt(keys[entry].split(':')[1],16),identity);assert.equal(random.word,Math.imul(seed,0x278dde6d)>>>0);}
});
