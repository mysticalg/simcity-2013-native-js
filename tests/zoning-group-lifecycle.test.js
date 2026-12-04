import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeZoningState,snapshotNativeZoningState} from './helpers/native-zoning-state.js';
import {resetNativeZoningMetaLot} from '../src/zoning-meta-lot.js';
import {rebuildNativeZoningGroupCaches,clearNativeZoningGroups,activateNativeZoningGroups} from '../src/zoning-group-lifecycle.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-zoning-lifecycle.json',import.meta.url),'utf8'));
function state(row){
  const s=nativeZoningState(row);
  for(const group of s.groups.values()){group.boundaryHandles=[];group.pathHandles=[];}
  (row.groupState??[]).forEach((config,i)=>{
    const group=s.groups.get(i);
    for(const field of ['boundary','mixedPath','boundaryHandles','pathHandles','processorIndex'])if(field in config)group[field]=structuredClone(config[field]);
    if(config.staleFirstMember)group.members[0]='00000002'+group.members[0].slice(8);
    if(config.processorIndex>=0)s.processorSlots.get(config.processorIndex).field0c=4+4*group.members.length;
  });
  return s;
}
function snapshot(s,created=[]){return {...snapshotNativeZoningState(s,created),lastZoneId:s.lastZoneId,processorCounts:[...s.processorSlots.values()].map(r=>r.field0c)};}
test('original group cache, detach, clear and activation match 114 instruction reference steps',()=>{
  assert.equal(source.cases.length,66);
  source.cases.forEach((row,i)=>{
    const s=state(row);
    row.actions.forEach((action,j)=>{
      let created=[];const index=action.index??0;
      if(action.operation==='cache')rebuildNativeZoningGroupCaches(s,index);
      else if(action.operation==='reset')resetNativeZoningMetaLot(s,index,{detachFrontages:action.detachFrontages});
      else if(action.operation==='clear')clearNativeZoningGroups(s);
      else ({created}=activateNativeZoningGroups(s,{...row.options,zoneId:action.zoneId}));
      assert.deepEqual(snapshot(s,created),row.expected[j],'native lifecycle '+i+' step '+j);
    });
  });
});
test('ordered native caches compare low indices and retain the first generation value',()=>{
  const row=source.cases.find(r=>r.frontages[1].pathId==='0000000200000000'&&r.frontages[2].pathId==='0000000400000000'),s=state(row);
  rebuildNativeZoningGroupCaches(s,0);assert.deepEqual(s.groups.get(0).pathHandles,['0000000200000000','0000000600000001']);assert.equal(s.groups.get(0).mixedPath,true);
});
test('invalid activation input preserves existing zoning state',()=>{
  const row=source.cases[0],s=state(row),before=structuredClone(snapshot(s));
  for(const options of [{...row.options,pathMask:[]},{...row.options,overlapThreshold:undefined},{...row.options,workLimit:0},{...row.options,roads:[{skipByte:0,pathType:3,endpointAt20:[]}]},{...row.options,phase:'zoned'}]){
    assert.throws(()=>activateNativeZoningGroups(s,options),/Invalid/);assert.deepEqual(snapshot(s),before);
  }
});
test('clearing groups permits a fresh generation-zero rebuild without changing zone resources',()=>{
  const row=source.cases.find(r=>r.actions.some(a=>a.operation==='clear')),s=state(row),zones=[...s.frontages.values()].map(r=>r.zoneId);
  clearNativeZoningGroups(s);assert.equal(s.groups.size,0);assert.deepEqual(s.groupPool.snapshot(),{values:[],free:[]});assert.equal(s.lastZoneId,0);
  assert.deepEqual([...s.frontages.values()].map(r=>r.zoneId),zones);assert.ok([...s.frontages.values()].every(r=>r.groupIndex===-1));
  activateNativeZoningGroups(s,row.options);assert.equal(s.groupPool.handleAt(0),'0000000000000000');assert.equal(s.lastZoneId,row.options.zoneId);
});
