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
