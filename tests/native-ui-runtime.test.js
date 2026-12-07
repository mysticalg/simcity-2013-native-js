import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../assets/ui/native-runtime/',import.meta.url);
const read=name=>readFileSync(new URL(name,root));
const catalog=JSON.parse(read('catalog.json')),receipt=JSON.parse(read('source.json'));

test('bundled original UI framework, skins and images retain their recovery hashes',()=>{
 assert.equal(receipt.sources['67771f5c:40464200:7d14be70'].sha256,'d36bed616d7116f33240b02c1a093739c1abb03da7f5a5e3f3da3f8923d68ac1');
 for(const [name,source] of Object.entries(receipt.files)){
  const bytes=read(name);
  assert.equal(bytes.length,source.bytes,name);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),source.sha256,name);
 }
});

test('construction service layouts use original category references, shared item cards, native paging and submenu skins',()=>{
 const services=['Power','Water','Sewage','Government','Waste Disposal','Fire','Health','Police','Education','Mass Transit','Parks'];
 assert.deepEqual(Object.keys(catalog.constructionLayouts),services);
 assert.equal(catalog.constructionLayouts.Power,'Layouts/Palette/PalettePanel.js');
 assert.equal(catalog.constructionLayouts.Water,catalog.constructionLayouts.Power);
 assert.equal(catalog.constructionLayouts.Parks,'Layouts/Browser/Construction-e99fff56.js');
 assert.equal(catalog.constructionLayouts['Mass Transit'],catalog.constructionLayouts.Parks);
 assert.equal(catalog.constructionLayouts.Government,'Layouts/Browser/Construction-ec7f8b74.js');
 const find=(node,id)=>node.controlID===id?node:(node.children??[]).map(child=>find(child,id)).find(Boolean);
 for(const path of new Set(Object.values(catalog.constructionLayouts))){
  const layout=catalog.layouts[path];assert.equal(layout.width,1024);assert.ok(find(layout,161793066),path);assert.ok(find(layout,185281788),path);assert.ok(find(layout,185281790),path);
 }
 assert.ok(find(catalog.layouts[catalog.constructionLayouts.Parks],204052135));
 const item=catalog.layouts['Layouts/Palette/BuildingItemUI.js'];assert.equal(item.width,124);assert.equal(item.height,98);assert.ok(find(item,158753137));assert.ok(find(item,158840632));
 const tab=find(catalog.layouts['Layouts/Palette/PaletteSubCategoryButton.js'],204051110);assert.equal(tab.drawable.images.length,8);assert.ok(catalog.images[tab.drawable.images[3]]);assert.ok(catalog.images[tab.drawable.images[4]]);
});

test('every original panel layout image, nested layout and English locale reference is bundled',()=>{
 let images=0,layouts=0,locales=0;
 function visit(value){
  if(typeof value==='string'){
   if(/^(?:\.\.\/)?Graphics\/.+\.png$/i.test(value)){assert.ok(catalog.images[value],value);read(catalog.images[value]);images++;}
   const locale=value.match(/^\/([^/]+\.json)\/(0x[0-9a-f]+)$/i);
   if(locale){assert.ok(catalog.locale[locale[1]],value);locales++;}
  }else if(Array.isArray(value))value.forEach(visit);
  else if(value&&typeof value==='object'){
   if(value.layoutPath){assert.ok(catalog.layouts[value.layoutPath],value.layoutPath);layouts++;}
   if(value.tableID&&value.stringID){assert.ok(catalog.locale[value.tableID],value.tableID);locales++;}
   Object.values(value).forEach(visit);
  }
 }
 Object.values(catalog.layouts).forEach(visit);
 assert.ok(images>90);assert.ok(layouts>10);assert.ok(locales>100);
 assert.equal(catalog.populationBindings['253718205'],'residential.data.totalWorkers.value');
 assert.equal(catalog.populationBindings['253718820'],'residential.data.totalShoppers.value');
 assert.equal(catalog.populationBindings['253721545'],'residential.data.totalKids.value');
});
