import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initializeResourceBins} from '../src/resource-init.js';
import {selectedGlobalBins} from '../src/global-bins.js';
import {runUnitRule,runUnitRuleChain} from '../src/unit-rules.js';
const json=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url)));
const creation=json('assets/rules/residential-create.json'),initial=json('assets/rules/resource-init.json');
const definitions=json('assets/rules/global-bins.json'),bootstrap=json('assets/regions/cape-trinity/1027-globals.json');
function contextFor(asset){
 const profile=creation.assets[asset];
 return {...profile,completeFloatProperties:true,completeKeyProperties:true,completeIntProperties:true,local:initializeResourceBins(initial.assets[asset]).bins,global:selectedGlobalBins(definitions,bootstrap,creation.globalResources),localFlags:BigInt(profile.initialFlagsWords[0])|(BigInt(profile.initialFlagsWords[1])<<32n),boundTransaction:null};
}

test('all residential creation profiles preserve actual initial flags and ordered slot-1 source registrations',()=>{
 const homes=json('assets/catalog.json').filter(a=>a.category==='r');
 assert.equal(homes.length,18);assert.equal(Object.keys(creation.rules).length,113);assert.equal(creation.eventSlot,1);assert.equal(creation.eventProperty,'08327d49');
 for(const asset of homes){
  const profile=creation.assets[asset.id],layers=initial.assets[asset.id].layers;
  assert.equal(profile.unit,asset.unitId);assert.deepEqual(profile.initialFlagsWords,[0,0]);assert.ok(profile.layers.every(layer=>layer.initialFlags===null));
  assert.deepEqual(profile.layers.map(layer=>[layer.bundle,layer.core]),layers.map(layer=>[layer.bundle,layer.core]));
  const expected=layers.flatMap((layer,index)=>(layer.ruleRegistrations['08327d49']??[]).map((ref,i)=>({rule:ref[0].toString(16).padStart(8,'0'),layer:index,index:i,bundle:layer.bundle})));
  assert.deepEqual(profile.registrations,expected);assert.ok(expected.some(row=>row.rule==='6f51dacc'&&row.bundle==='182d2924'));assert.ok(expected.some(row=>row.rule==='c273cfd8'));
  assert.deepEqual(profile.canCreateRegistrations,layers.flatMap((layer,index)=>(layer.ruleRegistrations['08327d48']??[]).map((ref,i)=>({rule:ref[0].toString(16).padStart(8,'0'),layer:index,index:i,bundle:layer.bundle}))));
  assert.ok(expected.every(row=>!['ed171d40','ed171d43','ed171d42'].includes(row.rule)));
 }
});

test('supported creation subprogram sets desirability and counters without seeding residents or vacancy',()=>{
 for(const [asset,profile] of Object.entries(creation.assets)){
  const context=contextFor(asset),before=JSON.stringify(creation),workers=[0xc34ce87f,0xc34ce87c,0xc34ce87d].filter(resource=>context.local.get(resource));
  assert.equal(context.localFlags,0n);for(const resource of workers)assert.equal(context.local.get(resource).amount,0);
  // These exact independently supported records belong to the actual slot.
  // This does not skip unsupported records to claim whole-event execution.
  assert.equal(runUnitRule(creation.rules.c273cfd8,context).ok,true);assert.equal(context.localFlags&(1n<<30n),1n<<30n);
  const counter=runUnitRule(creation.rules['2c20f863'],context);assert.equal(counter.ok,true);
  assert.equal(context.localFlags&(1n<<22n),0n);for(const resource of workers)assert.equal(context.local.get(resource).amount,0);
  assert.equal(JSON.stringify(creation),before);assert.ok(profile.registrations.some(row=>row.rule==='2c20f863'));
 }
});

test('the original construction initializer requires its real property-view owner before mutating a home',()=>{
 const context=contextFor(Object.keys(creation.assets)[0]),rule=creation.rules['6f51dacc'];
 assert.equal(rule.raw[30],0x14e5cde1);assert.deepEqual(rule.localControl.setValue,[1<<13,0]);
 assert.deepEqual(rule.scopes.local,[{resource:0xebacef66,input:0,output:1},{resource:0x1cbf8231,input:1,output:-2}]);
 assert.throws(()=>runUnitRuleChain(creation.rules,'6f51dacc',context),/Unsupported native/);assert.equal(context.localFlags,0n);assert.equal(context.local.get(0xebacef66).amount,0);
});

test('construction creation executes its original fallback with declared bins and an explicit state-property receiver',()=>{
 const asset=Object.keys(creation.assets)[0],context=contextFor(asset),base=creation.graphicsPropertySets[creation.assets[asset].graphicsBase],changes=[];
 context.unitPropertyView={base,selector:0,alternateGroup:0,current:base,lookup:(instance,group)=>creation.graphicsPropertySets[group.toString(16).padStart(8,'0')+':'+instance.toString(16).padStart(8,'0')]??null};
 context.onPropertyViewChanged=(properties,selector)=>changes.push({properties,selector});
 assert.equal(context.local.get(0x1cbf8231),undefined);
 const result=runUnitRuleChain(creation.rules,'6f51dacc',context);assert.deepEqual(result.trace.map(row=>[row.id,row.ok]),[['6f51dacc',false],['2d28528d',true]]);
 assert.equal(context.localFlags&(1n<<13n),1n<<13n);assert.equal(context.local.get(0xebacef66).amount,1);assert.equal(context.unitPropertyView.selector,0xebacef66);assert.equal(changes.length,1);assert.equal(changes[0].selector,0xebacef66);
 assert.equal(context.unitPropertyView.current,base);assert.equal(creation.assets[asset].intProperties['0a7bb624'],2);
 for(const resource of [0xc34ce87f,0xc34ce87c,0xc34ce87d])if(context.local.get(resource))assert.equal(context.local.get(resource).amount,0);
});

test('all selected creation globals exist in original declarations and bootstrap, while unsupported map initializers remain guarded',()=>{
 const context=contextFor(Object.keys(creation.assets)[0]);assert.equal(creation.globalResources.length,53);
 for(const resource of creation.globalResources)assert.ok(context.global.get(resource));
 const mapInitializers=Object.values(creation.rules).filter(rule=>rule.raw[1]===0x18);assert.equal(mapInitializers.length,21);
 for(const rule of mapInitializers){const before=context.localFlags;assert.throws(()=>runUnitRule(rule,context),/Unsupported native/);assert.equal(context.localFlags,before);}
});
