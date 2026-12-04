import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ResourceBins} from '../src/bin-rules.js';
import {createNativeUnitTree} from '../src/unit-tree.js';
import {CONNECTED_RESOURCE_FLAG,singleConnectedUnitContext,runUnitRule} from '../src/unit-rules.js';
const json=p=>JSON.parse(readFileSync(p));
const source=json('assets/rules/connected-scope-source.json'),secondary=json('assets/rules/secondary-units.json'),resources=json('assets/rules/resource-init.json'),wind=json('assets/rules/wind.json');
const tree=()=>createNativeUnitTree(secondary,resources,'b5923139-a8a8d19e');
const snapshot=bins=>[...bins.bins].map(([id,bin])=>[id,{...bin}]);

test('sixteen complete literal connected tables match the selector and retain source identity',()=>{
  assert.equal(source.matches.length,16);assert.equal(source.flag,CONNECTED_RESOURCE_FLAG);
  assert.equal(source.compiledSource.sha256,json('assets/rules/agent-scope-source.json').compiledSource.sha256);
  for(const match of source.matches){
    assert.equal(match.flags,0x80000000);assert.deepEqual(match.operations,source.rules[match.rule].scopes.nearby);
    assert.ok(match.commands.every(c=>c.sourceLine>0));assert.match(match.source.sha256,/^[a-f0-9]{64}$/);
  }
  assert.deepEqual(source.windExample.rule,wind.rules['61f012d8']);
  assert.equal(source.currentMainSource.sha256,wind.source.sha256);
  assert.deepEqual(source.identities.ids,{kResourceIDPowerToTransmit:0x757068cf,kResourceIDPeakPower:0x4563d883});
  assert.equal(source.identities.source.sha256,json('assets/rules/unit-controls-source.json').uiSource.sha256);
  for(const file of source.windExample.files)assert.equal(createHash('sha256').update(readFileSync(file.file)).digest('hex'),file.sha256);
  for(const node of tree().nodes)for(const row of source.windExample.selectedBins[node.asset])
    assert.deepEqual(node.local.get(row.resource),{amount:row.amount,capacity:row.capacity});
});

test('original connected cost rule uses its one linked inventory and leaves a decoy nearby inventory untouched',()=>{
  const match=source.matches.find(m=>m.name==='HeroBase_SetCost_Police'),rule=source.rules[match.rule];
  const id=rule.scopes.nearby[0].resource;
  // Minimal explicit link fixture for this literal rule, not a spawned native Hero building.
  const unit={id:0,local:new ResourceBins([[id,0,10]]),connected:[]};
  const target={id:1,local:new ResourceBins([[id,3,10]]),connected:[unit]};unit.connected=[target];
  const nearby=new ResourceBins([[id,7,10]]),context=singleConnectedUnitContext(unit,{nearby});
  const result=runUnitRule(rule,context);
  assert.equal(result.ok,true);assert.equal(result.applied,3);
  assert.equal(unit.local.get(id).amount,3);assert.equal(target.local.get(id).amount,3);assert.equal(nearby.get(id).amount,7);
  assert.deepEqual(result.changes.map(c=>c.scope),['local','connected']);assert.equal(result.nextRule,rule.onSuccessRule);
});

test('original turbine contribution runs over the real recovered plant link without double counting',()=>{
  const {root,nodes}=tree(),child=nodes[1],context=singleConnectedUnitContext(child,{floatProperties:wind.floatProperties});
  const power=0x757068cf,previous=wind.rules['61f012d8'].fromBinOperations[0].sourceResource;
  child.local.get(0x66e9b6bc).amount=4; // Explicit wind-input fixture; native scheduler/agent gate is not claimed.
  const production=runUnitRule(wind.rules['c06ee7f8'],context);
  assert.equal(production.ok,true);assert.equal(production.nextRule,'e6972b5a');assert.equal(child.local.get(power).amount,40);
  assert.equal(root.local.get(previous).amount,0,'production leaf alone does not update its parent');
  // A separate explicit accounting invocation, not an invented production continuation.
  const contribution=wind.rules['61f012d8'];
  let result=runUnitRule(contribution,context);
  assert.equal(result.ok,true);assert.equal(result.nextRule,'d9cfc06e');assert.equal(result.applied,1);
  assert.equal(root.local.get(previous).amount,40);assert.equal(child.local.get(previous).amount,40);assert.equal(child.local.get(power).amount,40);
  assert.equal(result.changes.at(-1).scope,'connected');
  result=runUnitRule(contribution,context);assert.equal(result.ok,true);assert.equal(root.local.get(previous).amount,40,'repeat is replacement, not another +40');
  child.local.get(power).amount=60;runUnitRule(contribution,context);assert.equal(root.local.get(previous).amount,60);assert.equal(child.local.get(previous).amount,60);
  child.local.get(power).amount=20;result=runUnitRule(contribution,context);
  assert.equal(result.ok,false);assert.equal(result.nextRule,'d9cfc06e');assert.equal(root.local.get(previous).amount,60);assert.equal(child.local.get(previous).amount,60,'the original threshold refuses this decrease; no reset path is invented');
});

test('single-link context cannot infer a connection from parentage, duplicate targets or missing reciprocity',()=>{
  const disconnected=structuredClone(secondary);disconnected.assets['b5923139-a8a8d19e'].secondary[0].connected=false;
  const noLink=createNativeUnitTree(disconnected,resources,'b5923139-a8a8d19e');
  assert.equal(noLink.nodes[1].parent,noLink.root.id);assert.throws(()=>singleConnectedUnitContext(noLink.nodes[1]),/topology/);
  for(const edit of [({root,nodes})=>root.connected=[],({root,nodes})=>nodes[1].connected.push(root),({root,nodes})=>root.connected.push(nodes[1])]){
    const t=tree();edit(t);const before=t.nodes.map(n=>snapshot(n.local));
    assert.throws(()=>singleConnectedUnitContext(t.nodes[1]),/topology/);assert.deepEqual(t.nodes.map(n=>snapshot(n.local)),before);
  }
});

test('separately invoked single-source contributions preserve the other contribution at a shared parent',()=>{
  const {root,nodes}=tree(),first=nodes[1];
  // Explicit accounting fixture, not editable-module creation or native scheduling.
  const second=createNativeUnitTree(secondary,resources,'d552c1f3-5dc95780').root;
  second.id=2;second.connected=[root];root.connected.push(second);
  const rule=wind.rules['61f012d8'],power=rule.scopes.local[0].resource,previous=rule.fromBinOperations[0].sourceResource;
  first.local.get(power).amount=40;second.local.get(power).amount=60;
  const a=singleConnectedUnitContext(first),b=singleConnectedUnitContext(second);
  assert.equal(runUnitRule(rule,a).ok,true);assert.equal(runUnitRule(rule,b).ok,true);assert.equal(root.local.get(previous).amount,100);
  runUnitRule(rule,a);assert.equal(root.local.get(previous).amount,100);
  first.local.get(power).amount=50;runUnitRule(rule,a);assert.equal(root.local.get(previous).amount,110);
  assert.equal(second.local.get(previous).amount,60);assert.equal(first.local.get(previous).amount,50);
  assert.throws(()=>singleConnectedUnitContext(root),/single connected-unit topology/,'multi-target source dispatch remains unsupported');
});

test('missing, replaced and aliased connected state fails before native resource writes',()=>{
  const {root,nodes}=tree(),child=nodes[1],rule=wind.rules['61f012d8'],before=nodes.map(n=>snapshot(n.local));
  assert.throws(()=>runUnitRule(rule,{local:child.local,nearby:root.local}),/Unsupported.*connected-unit/);
  const context=singleConnectedUnitContext(child);
  for(const change of [c=>c.connected=child.local,c=>c.local=root.local,c=>c.nearby=root.local]){
    const bad={...context};change(bad);assert.throws(()=>runUnitRule(rule,bad),/Unsupported.*connected-unit/);
  }
  assert.throws(()=>singleConnectedUnitContext(child,{local:child.local}),/replace/);
  assert.deepEqual(nodes.map(n=>snapshot(n.local)),before);
});

test('mixed scope/action flags and the remaining turbine continuation stay guarded',()=>{
  const {nodes}=tree(),context=singleConnectedUnitContext(nodes[1]),before=snapshot(nodes[1].local);
  const mixed=structuredClone(wind.rules['61f012d8']);mixed.raw[1]=0x82000000;
  assert.throws(()=>runUnitRule(mixed,context),/Unsupported/);
  assert.throws(()=>runUnitRule(wind.rules['d9cfc06e'],context),/Unsupported/);
  assert.deepEqual(snapshot(nodes[1].local),before);
});
