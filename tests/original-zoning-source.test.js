import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
const source=JSON.parse(readFileSync('assets/rules/zoning-tools-source.json'));
test('original tool targets retain independent zone layers and a distinct unzoning action',()=>{
 for(const[category,menu,target,count,field]of[['r','d625659e','c51657e5',22,24],['c','d2c7ea02','617c1f67',30,48],['i','c19b0bd5','1c8b3668',18,80]]){
  const tool=source.tools[category];assert.equal(tool.menu,menu);assert.equal(tool.action,'6fe8d729');assert.equal(tool.target,target);assert.equal(tool.mode,0);assert.equal(tool.zoneRules.length,count);assert.equal(tool.field_0dbb7cb2,field);assert.equal(tool.field_0dbb7cb3,48);
  assert.ok(source.sources['00b1b104:40e0c300:'+target]);assert.ok(source.sources['00b1b104:40e0c100:'+target]);
 }
 assert.equal(source.tools.unzone.mode,1);assert.equal(source.tools.unzone.target,undefined);assert.equal(source.tools.unzone.menu,'7c7a8f59');
 assert.ok(!readFileSync('region.html','utf8').includes('id="zone-options"'),'The rejected replacement rectangle selector must not remain in the live interface');
});
test('all 70 registered zone rules resolve into the installed binary; the independent high-tech sample retains its exact record',()=>{
 assert.equal(source.zoneSource.sha256,'a388e3c15080a4721e7d0047da180f6ee9f38292060c67892fa34b952564c381');assert.equal(source.zoneSource.totalZoneRules,95);assert.equal(Object.keys(source.zoneRecords).length,70);
 for(const[id,row]of Object.entries(source.zoneRecords)){assert.equal(row.header.slice(0,8),id);assert.equal(row.header.length,42);assert.equal(row.arrays.length,3);assert.ok(row.offset>=4339037&&row.offset<4354252);for(const[index,rows]of row.arrays.entries())for(const raw of rows)assert.equal(raw.length,index===2?16:24);}
 const sample=source.zoneRecords['373da44c'];assert.equal(sample.offset,4343429);assert.equal(sample.header,'373da44c0000000000002024103f8000005266aa7b');assert.deepEqual(sample.arrays.map(a=>a.length),[5,1,6]);assert.equal(sample.arrays[0][2],'1d716f2e000000023f800000');assert.equal(sample.arrays[1][0],'9796ce25000000043f800000');
});

test('template inheritance links remain distinct from units in the master-declared group',()=>{
 assert.deepEqual(source.masterUnitGroupReferences,[[0xffffffff,0,0x40e0c000]]);
 let direct=0;
 for(const row of Object.values(source.zoneRecords)){
  if(row.unitMatches.some(unit=>unit.groupDeclaredByMaster))direct++;
  for(const unit of row.unitMatches){const group=parseInt(unit.tgi.split(':')[1],16);assert.equal(unit.groupDeclaredByMaster,group===0x40e0c000);for(const key of unit.ancestry)assert.ok(source.unitSources[key]);}
 }
 assert.equal(direct,55);assert.ok(source.zoneRecords['373da44c'].unitMatches.some(unit=>unit.tgi==='00b1b104:40e0c000:6b809ef1'&&unit.groupDeclaredByMaster));
});
