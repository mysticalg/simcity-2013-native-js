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
