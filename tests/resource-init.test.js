import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const data=JSON.parse(readFileSync(new URL('../assets/rules/resource-init.json',import.meta.url)));
const catalog=JSON.parse(readFileSync(new URL('../assets/catalog.json',import.meta.url)));
test('resource initialization evidence retains core, ordered unique bundles and exclusions for each installed building',()=>{
 assert.deepEqual(Object.keys(data.assets).sort(),catalog.map(a=>a.id).sort());
 for(const asset of catalog){const definition=data.assets[asset.id];assert.equal(definition.unit,asset.unitId);assert.equal(definition.layers[0].core,true);assert.equal(definition.layers[0].bundle,null);const bundles=definition.layers.slice(1).map(l=>l.bundle);assert.equal(new Set(bundles).size,bundles.length);assert.ok(bundles.every(id=>!definition.excludedBundles.includes(id)));for(const layer of definition.layers){for(const row of layer.declarations){assert.ok(Number.isInteger(row.resource));assert.ok(Number.isInteger(row.capacity));assert.ok(row.amount===null||Number.isInteger(row.amount));}for(const rows of Object.values(layer.propertyMappings))for(const row of rows){assert.ok(Number.isInteger(row.resource));assert.ok(Number.isInteger(row.property));}}}
});
test('installed water tower binds its float production property to WaterMin on the referenced bundle',()=>{
 const water=data.assets['bbf240b9-bbf240b9'];const layer=water.layers.find(l=>l.bundle==='a8d0e850');assert.ok(layer);assert.equal(layer.core,false);
 const mapping=layer.propertyMappings.amount.find(m=>m.resource===0x2b6a5afe);
 assert.deepEqual(mapping,{resource:0x2b6a5afe,property:0x0cd9c693,unitValue:80,unitValueIsFloat:true,multiplier:1});
 assert.ok(data.sources['00b1b104:40e0c700:a8d0e850']);
});
import { initializeResourceBins,nativeBinPropertyInteger } from '../src/resource-init.js';
import { runUnitRule } from '../src/unit-rules.js';
import { runBinRule } from '../src/bin-rules.js';
test('native water declarations initialize WaterMin then execute the original dynamic production record',()=>{
 const original=JSON.stringify(data.assets['bbf240b9-bbf240b9']);
 const {bins,trace}=initializeResourceBins(data.assets['bbf240b9-bbf240b9']);
 assert.deepEqual(bins.get(0x2b6a5afe),{amount:80,capacity:65535});
 assert.deepEqual(bins.get(0xd5ce61f8),{amount:1,capacity:0});
 const {rule}=JSON.parse(readFileSync(new URL('./fixtures/water-dynamic.json',import.meta.url)));
 const result=runUnitRule(rule,{local:bins});assert.equal(result.ok,true);assert.equal(result.applied,1);
 assert.deepEqual(bins.get(2079986297),{amount:80,capacity:65535});
 assert.ok(trace.some(x=>x.resource===0x2b6a5afe&&x.after===80));
 assert.equal(JSON.stringify(data.assets['bbf240b9-bbf240b9']),original);
 const produce={id:'bounds',operations:[{resource:0xd5ce61f8,input:0,output:1}]};
 assert.equal(runBinRule(produce,bins).ok,false);assert.equal(bins.get(0xd5ce61f8).amount,1);
});
test('native declaration merges use maximum values, ordinary bindings override, and core mappings stay skipped',()=>{
 const declaration=(capacity,amount)=>({resource:1,capacity,amount});
 const mapping={resource:1,property:2,unitValue:6,unitValueIsFloat:true,multiplier:1};
 const definition={layers:[
 {core:true,bundle:null,declarations:[declaration(10,2)],propertyMappings:{capacity:[],amount:[mapping]}},
 {core:false,bundle:'one',declarations:[declaration(5,3)],propertyMappings:{capacity:[],amount:[]}},
 ]};
 assert.deepEqual(initializeResourceBins(definition).bins.get(1),{amount:3,capacity:10});
 definition.layers.push({core:false,bundle:'two',declarations:[],propertyMappings:{capacity:[{...mapping,unitValue:4}],amount:[mapping]}});
 assert.deepEqual(initializeResourceBins(definition).bins.get(1),{amount:4,capacity:4});
});
test('original Float32 property conversion accepts fractional building operands without changing definitions',()=>{
 const asset=data.assets['6f1126f9-1947678f'],before=JSON.stringify(asset);
 const {bins}=initializeResourceBins(asset);assert.ok(bins.get(0x7dd2b9af));assert.equal(JSON.stringify(asset),before);
});

test('bin property multiplication and bit conversion match 96 original x86 blocks',()=>{
 const reference=JSON.parse(readFileSync(new URL('./fixtures/native-bin-property-conversion.json',import.meta.url)));
 assert.equal(reference.cases.length,96);
 for(const row of reference.cases)assert.equal(nativeBinPropertyInteger(row.value,row.multiplier),row.expected,JSON.stringify(row));
});

test('all catalogue buildings now construct their declared native unit inventories',async()=>{
 const {createNativeUnitTree}=await import('../src/unit-tree.js');
 const secondary=JSON.parse(readFileSync(new URL('../assets/rules/secondary-units.json',import.meta.url)));
 for(const asset of catalog){const tree=createNativeUnitTree(secondary,data,asset.id);assert.equal(tree.root.asset,asset.id);assert.ok(tree.nodes.length>=1);}
});
