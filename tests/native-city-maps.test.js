import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadNativeCityMaps} from '../src/native-city-maps.js';
const definitions=JSON.parse(readFileSync(new URL('../assets/rules/residential-maps.json',import.meta.url)));
const read=async file=>{const bytes=readFileSync(new URL('../assets/'+file,import.meta.url));return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);};
test('nine original map fields initialize from pinned buffers across all ten actual city sites',async()=>{
 assert.equal(definitions.sites.length,10);assert.equal(definitions.resources.length,9);
 for(const site of definitions.sites){const owner=await loadNativeCityMaps(definitions,site.key,read),snapshot=owner.snapshot();assert.equal(owner.fields.size,9);assert.ok(snapshot.fields.every(field=>field.changes.length===0));assert.deepEqual((await loadNativeCityMaps(definitions,site.key,read)).restore(JSON.parse(JSON.stringify(snapshot))).snapshot(),snapshot);}
});
test('map mutations persist independently and corrupt snapshots cannot partially replace current fields',async()=>{
 const site=definitions.sites[0],owner=await loadNativeCityMaps(definitions,site.key,read),other=await loadNativeCityMaps(definitions,site.key,read),id=definitions.resources[0],field=owner.fields.get(id),before=field.values[12];field.values[12]++;field.total++;field.revision++;
 const saved=owner.snapshot();other.restore(saved);assert.equal(other.fields.get(id).values[12],before+1);assert.deepEqual(other.snapshot(),saved);
 for(const change of [s=>s.fields.pop(),s=>s.fields.push(s.fields[0]),s=>s.fields[0].sha256='0'.repeat(64),s=>s.fields[0].changes=[[0,1],[0,2]],s=>s.fields[0].total='-1',s=>s.origin.site='unknown']){const bad=structuredClone(saved);change(bad);const old=other.snapshot();assert.throws(()=>other.restore(bad));assert.deepEqual(other.snapshot(),old);}
});
test('actual recovered scalar Unit regions preserve their distinct radii over source world coordinates',async()=>{
 const owner=await loadNativeCityMaps(definitions,definitions.sites[0].key,read),regions=owner.regions('2c59d37e-e5bc6ecd',[0,0]);assert.equal(regions.length,4);const sizes=regions.map(region=>region.reduce((n,[,a,b])=>n+b-a,0));assert.ok(sizes.every((n,i)=>!i||n>sizes[i-1]));
});
