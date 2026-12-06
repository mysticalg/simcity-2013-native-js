import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../assets/',import.meta.url),json=p=>JSON.parse(readFileSync(new URL(p,root)));
const lots=json('lots/catalog.json'),catalog=json('catalog.json');
test('all bundled buildings retain original lot palettes, dimensions and source image receipts',()=>{
 assert.deepEqual(Object.keys(lots.assets).sort(),catalog.map(a=>a.id).sort());
 for(const asset of catalog){const lot=lots.assets[asset.id];assert.deepEqual(lot.size,asset.size);assert.equal(lot.colors.length,4);assert.equal(lot.borders.length,4);assert.equal(lot.borderWidths.length,4);assert.ok(lot.period.every(n=>n>0));assert.ok(Number.isInteger(lot.baseTile)&&lot.baseTile>=0&&lot.baseTile<=15);assert.ok(lots.images[lot.mask]);assert.ok(lots.images[lot.atlas]);}
 assert.equal(Object.keys(lots.images).length,112);
 for(const image of Object.values(lots.images)){const bytes=readFileSync(new URL(image.file,root));assert.equal(createHash('sha256').update(bytes).digest('hex'),image.sha256);assert.equal(bytes.readUInt32BE(16),image.width);assert.equal(bytes.readUInt32BE(20),image.height);assert.ok(image.source.sha256.match(/^[a-f0-9]{64}$/));}
 const shader=readFileSync(new URL(lots.shader.file,root));assert.equal(createHash('sha256').update(shader).digest('hex'),lots.shader.glslSha256);
});
test('wind plant uses its original overlay offset, repeated base tile and authored palette',()=>{
 const lot=lots.assets['b5923139-a8a8d19e'];assert.deepEqual(lot.offset,[4,46]);assert.deepEqual(lot.period,[10,10]);assert.equal(lot.baseTile,4);assert.equal(lot.atlas,'a0da9e6c');assert.equal(lot.mask,'5b940350');assert.deepEqual(lot.colors[0],[0.18000000715255737,0.2199999988079071,0.23999999463558197,3]);
});

test('original lot relief and base coverage retain the shared atlas, authored heights and shader-helper receipts',()=>{
 assert.equal(new Set(Object.values(lots.assets).map(l=>l.normal)).size,1);
 for(const lot of Object.values(lots.assets)){assert.equal(lot.normal,'60e7805d');assert.ok(lots.images[lot.normal]);assert.equal(lot.colorHeights.length,4);assert.equal(lot.borderHeights.length,4);assert.ok([...lot.colorHeights,...lot.borderHeights].every(Number.isFinite));}
 const water=lots.assets['bbf240b9-bbf240b9'];assert.equal(water.colorHeights[0],-0.20000000298023224);assert.equal(water.borderHeights[1],.5);
 assert.deepEqual(lots.shader.helpers.map(h=>h.name),['overlayGetAlphaAndIndex','addOverlay','overlayGetHeight','baseGetAlpha']);
 assert.equal(lots.shader.baseCoverageSample.source,'normal-atlas-alpha');
 assert.equal(lots.shader.baseCoverageSample.blurWidth,4);assert.equal(lots.shader.baseCoverageSample.maskCenter,.47);
 for(const helper of lots.shader.helpers){assert.ok(helper.offset>0);assert.ok(helper.bytes>0);assert.match(helper.sha256,/^[a-f0-9]{64}$/);}
});
