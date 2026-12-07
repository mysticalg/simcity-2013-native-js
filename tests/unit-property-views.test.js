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
 const source=JSON.parse(readFileSync(new URL('../assets/rules/residential-create.json',import.meta.url))),selector=0x14e5cde1;
 const base={instance:7,group:0x40e0c100,properties:{}},view={instance:selector,group:0x40e0c100,properties:source.propertyViews['14e5cde1']},calls=[];
 const owner={base,alternateGroup:0,selector:0,current:base,lookup:(instance,group)=>instance===selector&&group===view.group?view:null};
 const context={unitPropertyView:owner,onPropertyViewChanged:(properties,id)=>calls.push({properties,id,actualSelector:owner.selector})};
 const prepared=prepareUnitPropertyView(source.rules['6f51dacc'],context);assert.equal(owner.selector,0);applyUnitPropertyView(prepared,context);assert.equal(owner.current,view);assert.deepEqual(calls,[{properties:view,id:selector,actualSelector:selector}]);
 applyUnitPropertyView(prepareUnitPropertyView(source.rules['6f51dacc'],context),context);assert.equal(calls.length,1);
 assert.deepEqual(view.properties['08a20f17'].value,[0,1,0]);
});
test('missing original owner or observer receiver rejects a view change before state mutation',()=>{
 const rule={raw:Array(36).fill(0)};rule.raw[30]=0x14e5cde1;
 assert.throws(()=>prepareUnitPropertyView(rule,{}),/property-view owner/);
 const owner={selector:0,alternateGroup:0,lookup:()=>null};assert.throws(()=>prepareUnitPropertyView(rule,{unitPropertyView:owner}),/state-change receiver/);assert.equal(owner.selector,0);
});
