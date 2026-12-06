import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {ORIGINAL_SERVICE_ICONS} from '../src/native-toolbar.js';
const read=p=>JSON.parse(readFileSync('assets/'+p)),catalog=read('catalog.json'),source=read('ui/road-menu/source.json'),toolbar=read('ui/native-toolbar/source.json');
test('native service glyphs, road thumbnails and base utility thumbnails retain original PNG receipts',()=>{
 for(const name of Object.values(ORIGINAL_SERVICE_ICONS)){const row=toolbar.images.find(r=>r.name===name);assert.ok(row,name);assert.equal(createHash('sha256').update(readFileSync('assets/'+row.file)).digest('hex'),row.sha256);}
 assert.equal(Object.keys(source.roads).length,7);for(const row of source.images){const bytes=readFileSync('assets/'+row.file);assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(createHash('sha256').update(bytes).digest('hex'),row.sha256);}
 for(const category of ['power','water'])for(const asset of catalog.filter(a=>a.category===category)){assert.ok(asset.thumbnail,asset.name);assert.ok(asset.nativeMenu);assert.ok(asset.nativeMenuOrders?.length);}
});
test('service inventories bind item order to the actual shared native category, including multi-parent education menus',()=>{
 for(const [group,parent]of Object.entries(source.commonCategoryParents))for(const asset of catalog.filter(a=>(a.buildGroup??{power:'Power',water:'Water'}[a.category])===group&&a.nativeMenuParents)){
  const index=asset.nativeMenuParents.findIndex(row=>row[0]===parseInt(parent,16));assert.ok(index>=0,asset.name);assert.equal(asset.nativeMenuOrder,asset.nativeMenuOrders[index]);
 }
 const names=group=>catalog.filter(a=>a.buildGroup===group&&a.nativeMenu).sort((a,b)=>a.nativeMenuOrder-b.nativeMenuOrder).map(a=>a.name);
 assert.deepEqual(names('Health'),['Clinic','Hospital']);assert.deepEqual(names('Education'),['Grade School','High School','Community College','University']);assert.deepEqual(names('Mass Transit'),['Shuttle Bus Depot','Park and Ride','Bus Terminal']);
});
