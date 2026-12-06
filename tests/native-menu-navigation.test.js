import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {nativeServiceCategory,nativeCategoryAssets,nativeCategoryItems} from '../src/native-menu-navigation.js';
const read=p=>JSON.parse(readFileSync('assets/'+p)),graph=read('ui/native-menus/catalog.json'),source=read('ui/native-menus/source.json'),catalog=read('catalog.json');
test('native Parks and transit subcategories follow declared groups, original names and original order',()=>{
 assert.deepEqual(graph.services.Parks,['07049250','d91c434f','97164e47','2a31842a','2982952b']);
 assert.deepEqual(graph.services.Parks.map(id=>graph.categories[id].name),['Basic (§)','Sports (§§)','Nature (§§)','Plaza  (§§§)','Formal (§§§)']);
 assert.deepEqual(graph.services['Mass Transit'].map(id=>graph.categories[id].name),['Buses','Streetcars','Trains','Boats','Planes']);
 assert.equal(graph.toolbar.find(row=>row.service==='Parks').id,'899bea70');assert.equal(graph.toolbar.find(row=>row.service==='Mass Transit').id,'cbc27856');
 assert.equal(nativeServiceCategory(graph,'Parks','invalid').id,'07049250');assert.equal(nativeServiceCategory(graph,'Parks','97164e47').name,'Nature (§§)');
});
test('service selection cannot expose editor-only park parts or fall back to an unrelated placeable building',()=>{
 const rootItems=new Set(graph.services.Parks.flatMap(id=>graph.categories[id].items.map(row=>row.entry)));
 for(const id of ['05cac7b5','28e3dacc','8c673576']){assert.ok(!rootItems.has(id),id);assert.ok(Object.values(graph.editorPalettes).some(row=>row.items.some(item=>item.entry===id)),id);}
 const names=id=>nativeCategoryAssets(graph,graph.categories[id],catalog).map(asset=>asset.unitId);
 assert.deepEqual(names('07049250'),['ac6d23f5','beaa1c30','beaa1c33']);assert.deepEqual(names('d91c434f'),['412b4b21']);assert.deepEqual(names('97164e47'),['6514772e']);
 assert.deepEqual(names('2a31842a'),[]);assert.deepEqual(names('2982952b'),[]);assert.ok(nativeCategoryItems(graph,graph.categories['2a31842a']).length>0);
});
test('native root icon identities use the actual palette normal/selected resources and retained PNG receipts',()=>{
 assert.equal(graph.toolbarStyle.normal.width,38);assert.equal(graph.toolbarStyle.selected.width,47);
 assert.ok(graph.toolbarStyle.normal.images[0]);assert.ok(graph.toolbarStyle.selected.images[0]);assert.notEqual(graph.toolbarStyle.normal.images[0],graph.toolbarStyle.selected.images[0]);
 for(const [service,normal,selected]of [['Roads','icn_sci_Roads','icn_sci_roads_white'],['Power','icn_sci_power','icn_sci_power_white'],['Water','icn_sci_Water','icn_sci_Water_white'],['Parks','icn_sci_parksculture','icn_sci_parksculture_white']]){
  const row=graph.toolbar.find(row=>row.service===service);assert.equal(row.icons[0],'ui/native-toolbar/'+normal+'.png');assert.equal(row.icons[4],'ui/native-toolbar/'+selected+'.png');
 }
 for(const row of source.images)assert.equal(createHash('sha256').update(readFileSync('assets/'+row.file)).digest('hex'),row.sha256,row.file);
 assert.ok(!graph.toolbar.some(row=>row.debug));assert.equal(graph.toolbar.length,15);
});
