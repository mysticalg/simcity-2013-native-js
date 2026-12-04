import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeZoningIntervals} from '../src/zoning-intervals.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-zoning-intervals.json',import.meta.url),'utf8'));
const id=(n,g=1)=>g.toString(16).padStart(8,'0')+n.toString(16).padStart(8,'0');
test('frontage ranges match 113 native comparator and prepared merge-loop executions',()=>{
  assert.equal(source.cases.length,113);
  for(const [index,row] of source.cases.entries()){
    const before=structuredClone(row);
    const ranges=nativeZoningIntervals(row.selected,row.records);
    assert.deepEqual(ranges.map(({lotIds,...command})=>command),row.expected,'native range case '+index);
    assert.deepEqual(row,before,'range assembly cannot change input records or selection');
    assert.deepEqual(ranges.flatMap(r=>r.lotIds).sort(),[...row.selected].sort());
  }
});
test('only live explicit next links join; numeric gaps may join and numeric overlaps may remain separate',()=>{
  const records=[{id:id(1),pathIndex:1,zoneId:0xffffffff,start:0,end:.2,next:id(2)},{id:id(2),pathIndex:1,zoneId:0xffffffff,start:.3,end:.5,next:null}];
  const joined=nativeZoningIntervals([id(2),id(1)],records);
  assert.equal(joined.length,1);assert.equal(joined[0].end,.5);assert.deepEqual(joined[0].lotIds,[id(1),id(2)]);
  const overlap=records.map(r=>({...r}));overlap[0].end=.8;overlap[0].next=null;
  assert.equal(nativeZoningIntervals([id(1),id(2)],overlap).length,2);
  overlap[0].next=id(2,2);
  assert.equal(nativeZoningIntervals([id(1),id(2)],overlap).length,2,'stale generation must not resolve by index alone');
});
test('current zone or road-part boundaries split ranges, preserving the native float values',()=>{
  const records=[{id:id(1),pathIndex:4,zoneId:0xffffffff,start:.1,end:.3,next:id(2)},{id:id(2),pathIndex:4,zoneId:2,start:.3,end:.6,next:null}];
  const split=nativeZoningIntervals([id(2),id(1)],records);
  assert.equal(split.length,2);assert.equal(split[0].end,Math.fround(.3));assert.equal(split[1].zoneId,2);
  records[1].zoneId=0xffffffff;records[1].pathIndex=5;
  assert.equal(nativeZoningIntervals([id(1),id(2)],records).length,2);
});
test('installed zone resource IDs retain their high bits and never become runtime array indices',()=>{
  for(const zoneId of [0xc51657e5,0x617c1f67,0x1c8b3668,0xffffffff]){
    const records=[{id:id(1),pathIndex:1,zoneId,start:0,end:.5,next:id(2)},{id:id(2),pathIndex:1,zoneId,start:.5,end:1,next:null}];
    const result=nativeZoningIntervals([id(1),id(2)],records);
    assert.equal(result.length,1);assert.equal(result[0].zoneId,zoneId);
  }
});
test('ambiguous pool generations, missing selections and malformed handles cannot create partial commands',()=>{
  const row={id:id(1),pathIndex:0,zoneId:0xffffffff,start:0,end:1,next:null};
  assert.deepEqual(nativeZoningIntervals([],[]),[]);
  assert.throws(()=>nativeZoningIntervals([id(1),id(2)],[row]),/absent|stale/);
  assert.throws(()=>nativeZoningIntervals([id(1)],[row,{...row,id:id(1,2)}]),/ambiguous/);
  for(const patch of [{id:'ffffffffffffffff'},{id:'0000000180000000'},{next:'invalid'},{next:undefined},{start:NaN},{pathIndex:-1}])
    assert.throws(()=>nativeZoningIntervals([],[{...row,...patch}]),/native|bounds/);
});
