import{test}from'node:test';import assert from'node:assert/strict';import{zoneFrontageChains}from'../src/zone-frontage.js';
const id=n=>BigInt(n).toString(16).padStart(16,'0'),lot=(n,a,b,road=1,zone=id(0xc51657e5))=>({id:id(n),cornerA:id(a),cornerB:id(b),road,zone});
test('frontage aggregation uses shared corner identities, road and zone, preserving orientation',()=>{
 const rows=[lot(1,10,11),lot(2,11,12),lot(3,12,13,2),lot(4,12,13,1,id(0x617c1f67)),lot(5,20,21)];
 const groups=zoneFrontageChains(rows);assert.equal(groups.length,4);assert.deepEqual(groups.find(g=>g.lotIds[0]===id(1)).lotIds,[id(1),id(2)]);assert.deepEqual(zoneFrontageChains([...rows].reverse()),groups);assert.deepEqual(rows[0],lot(1,10,11));
});
test('closed frontage is retained as a cycle, not truncated or joined to separate components',()=>{
 const groups=zoneFrontageChains([lot(3,12,10),lot(1,10,11),lot(2,11,12),lot(4,20,21)]);assert.equal(groups[0].closed,true);assert.deepEqual(groups[0].cornerIds,[id(10),id(11),id(12),id(10)]);assert.equal(groups[1].closed,false);
});
test('64-bit identities retain high words and branches/degenerate or duplicate records cannot silently merge',()=>{
 const a=lot(1,10,11);a.cornerA='ffffffff0000000a';assert.equal(zoneFrontageChains([a])[0].cornerIds[0],a.cornerA);
 for(const rows of [[lot(1,10,10)],[lot(1,10,11),lot(1,11,12)],[lot(1,10,11),lot(2,10,12)],[lot(1,10,12),lot(2,11,12)],[{...a,road:-1}],[{...a,cornerA:10}],[{...a,cornerA:'ffffffffffffffff'}]])assert.throws(()=>zoneFrontageChains(rows),/frontage|zoning/i);
});
