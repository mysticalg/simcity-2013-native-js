import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bindNativeZoningFrontage} from '../src/zoning-frontage-binding.js';
import {nativeZoningIntervals} from '../src/zoning-intervals.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-zoning-binding.json',import.meta.url),'utf8'));
function state(row){return {frontages:new Map(row.records.map(r=>[r.id,structuredClone(r)])),paths:new Map(row.paths.map(p=>[p.id,structuredClone(p)])),endpoints:structuredClone(row.endpoints),pathTypeMask:[...row.pathTypeMask]};}
test('frontage path/range binding matches 112 original instruction executions',()=>{
  assert.equal(source.cases.length,112);
  for(const [index,row] of source.cases.entries()){
    const pool=state(row);bindNativeZoningFrontage(row,pool);
    assert.deepEqual({records:[...pool.frontages.values()],endpoints:pool.endpoints},row.expected,'native binding '+index);
  }
});
test('generated links assemble one command range on either original signed side',()=>{
  for(const side of [-1,1]){
    const row=source.cases[0],pool=state(row);pool.frontages.clear();
    let previousId=null;
    for(let i=0;i<3;i++){
      const id='00000002'+i.toString(16).padStart(8,'0');
      pool.frontages.set(id,{id,pathId:null,pathLength:0,pathAllowed:false,previous:null,next:null,start:0,end:0,zoneId:0xffffffff,pathIndex:0});
      bindNativeZoningFrontage({id,previousId,metadata:{...row.metadata,side,distance:(i+1)*8,startFraction:i*.08}},pool);previousId=id;
    }
    const records=[...pool.frontages.values()],ranges=nativeZoningIntervals(records.map(r=>r.id),records);
    assert.equal(ranges.length,1);assert.equal(ranges[0].lotIds.length,3);
    assert.equal(ranges[0].start,side<0?Math.fround(-.24):0);
    assert.equal(ranges[0].end,side<0?-0:Math.fround(.24));
  }
});
test('invalid binding input cannot partially modify links or path endpoint state',()=>{
  const row=source.cases.find(row=>row.paths.some(path=>path.id===row.metadata.pathId)),pool=state(row),before=structuredClone(pool);
  pool.paths.get(row.metadata.pathId).pathType=-1;
  assert.throws(()=>bindNativeZoningFrontage(row,pool),/path type/);
  assert.deepEqual(pool.frontages,before.frontages);assert.deepEqual(pool.endpoints,before.endpoints);
  assert.throws(()=>bindNativeZoningFrontage({...row,metadata:{...row.metadata,total:0}},pool),/metadata/);
  assert.throws(()=>bindNativeZoningFrontage({...row,id:'ffffffffffffffff'},pool),/handle/);
});
