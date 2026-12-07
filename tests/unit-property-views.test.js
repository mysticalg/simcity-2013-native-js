import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveNativeUnitPropertyView,prepareUnitPropertyView,applyUnitPropertyView} from '../src/unit-property-views.js';
const reference=JSON.parse(readFileSync(new URL('./fixtures/native-unit-property-views.json',import.meta.url)));
test('property-view selection matches 168 complete original resolver executions',()=>{
 assert.equal(reference.cases.length,168);
 for(const row of reference.cases){const queries=[],lookup=(instance,group)=>{queries.push([instance,group]);return row.sets.find(set=>set.instance===instance&&set.group===group)??null;};
  const result=resolveNativeUnitPropertyView(row.base,row.alternateGroup,row.selector,lookup);assert.deepEqual([result.instance,result.group],row.result);assert.deepEqual(queries,row.queries);
 }
});
test('the actual construction view is selected before its required state-change receiver runs',()=>{
 const source=JSON.parse(readFileSync(new URL('../assets/rules/residential-create.json',import.meta.url))),selector=0x14e5cde1,profile=source.assets['2c59d37e-e5bc6ecd'];
 const base=source.graphicsPropertySets[profile.graphicsBase],view=source.graphicsPropertySets['41e1c000:c8a6090b'],calls=[];
 const owner={base,alternateGroup:0,selector:0,current:base,lookup:(instance,group)=>source.graphicsPropertySets[group.toString(16).padStart(8,'0')+':'+instance.toString(16).padStart(8,'0')]??null};
 const context={unitPropertyView:owner,onPropertyViewChanged:(properties,id)=>calls.push({properties,id,actualSelector:owner.selector})};
 const prepared=prepareUnitPropertyView(source.rules['6f51dacc'],context);assert.equal(owner.selector,0);applyUnitPropertyView(prepared,context);assert.equal(owner.current,view);assert.deepEqual(calls,[{properties:view,id:selector,actualSelector:selector}]);
 applyUnitPropertyView(prepareUnitPropertyView(source.rules['6f51dacc'],context),context);assert.equal(calls.length,1);
 assert.equal(view.group,0x41e1c000);assert.equal(view.instance,0xc8a6090b);assert.ok(view.properties['00f9efbb']);assert.equal(base.group,0x40a1a10b);
});
test('missing original owner or observer receiver rejects a view change before state mutation',()=>{
 const rule={raw:Array(36).fill(0)};rule.raw[30]=0x14e5cde1;
 assert.throws(()=>prepareUnitPropertyView(rule,{}),/property-view owner/);
 const owner={selector:0,alternateGroup:0,lookup:()=>null};assert.throws(()=>prepareUnitPropertyView(rule,{unitPropertyView:owner}),/state-change receiver/);assert.equal(owner.selector,0);
});
