import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const root=new URL('../assets/',import.meta.url);
const read=path=>readFileSync(new URL(path,root));
const catalog=JSON.parse(read('ui/native-inspector/catalog.json'));
const receipt=JSON.parse(read('ui/native-inspector/source.json'));
const assets=JSON.parse(read('catalog.json'));
const find=(node,id)=>node.controlID===id?node:(node.children??[]).map(child=>find(child,id)).find(Boolean);

test('original inspector resources retain recovery hashes and complete image/layout/locale closure',()=>{
 assert.deepEqual(catalog.missingImages,[]);
 assert.deepEqual(receipt.missingImages,[]);
 assert.equal(receipt.sources['67771f5c:0b074e5a:2bdc8bdd'].package,'SimCity_Game.package');
 assert.equal(receipt.sources['67771f5c:40464200:7ccc548c'].sha256,'64663354fabd086c7dd8e02cc2f9ad317f0a1de5332ec0fddd173bf283771f37');
 for(const[path,source]of Object.entries(receipt.files)){
  const bytes=read('ui/native-inspector/'+path);
  assert.equal(bytes.length,source.bytes,path);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),source.sha256,path);
 }
 function visit(value){
  if(typeof value==='string'){
   if(/^(?:\.\.\/)?Graphics\/.+\.png$/i.test(value)){assert.ok(catalog.images[value],value);read(catalog.images[value]);}
   const locale=value.match(/^\/([^/]+\.json)\/(0x[0-9a-f]+)$/i);if(locale)assert.ok(catalog.locale[locale[1]],value);
  }else if(Array.isArray(value))value.forEach(visit);
  else if(value&&typeof value==='object'){
   if(value.layoutPath)assert.ok(catalog.layouts[value.layoutPath],value.layoutPath);
   if(value.tableID&&value.stringID)assert.ok(catalog.locale[value.tableID],value.tableID);
   Object.values(value).forEach(visit);
  }
 }
 Object.values(catalog.layouts).forEach(visit);
});

test('every supported original building resolves its inherited inspector and original category icon',()=>{
 assert.equal(Object.keys(catalog.assets).length,assets.length);
 for(const asset of assets){
  const definition=catalog.assets[asset.id];assert.ok(definition,asset.id);
  assert.ok(catalog.layouts[definition.layout],asset.id);
  assert.equal(definition.visual.length,3,asset.id);
  if(definition.icon)read(definition.icon);
  assert.ok(Array.isArray(definition.baseItems));assert.ok(Array.isArray(definition.extendedItems));
 }
 assert.ok(new Set(Object.values(catalog.assets).map(row=>row.icon)).size>5);
 assert.match(catalog.limitations.join(' '),/static visual may describe construction state/);
});

test('native building close reference, operating toggle and road actions retain authored bindings',()=>{
 const building=catalog.layouts['Layouts/Original/Inspector-2bdc8bdd.js'];
 assert.equal(building.width,278);
 const close=find(building,248008263);
 assert.equal(close.layoutPath,'Layouts/GlobalUI/CloseButton.js');
 assert.equal(close.exposedProperties[0].currentValue,'0x0ec84e47');
 assert.ok(find(building,215191523));assert.ok(find(building,212238278));
 const toggle=find(catalog.layouts['Layouts/PopupMenu/PopupMenuItemToggle-onOff.js'],181820548);
 assert.equal(toggle.buttonType,1);assert.equal(toggle.drawable.images.length,8);
 const road=catalog.layouts['Layouts/Rollovers/RoadSelect.js'];
 for(const id of [247764469,247762688,247762686,247762610])assert.ok(find(road,id));
 assert.ok(find(catalog.layouts['Layouts/Rollovers/RolloverItemSmallTextCenter2Row.js'],241819987).visibility);
 assert.ok(catalog.locale['BuildingRollover.json']['0x0e59b2cf']);
});
