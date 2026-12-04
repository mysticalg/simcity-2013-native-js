import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nativeBuildingPaletteU,nativeBuildingPaletteCoordinates} from '../src/building-palette.js';
test('original palette selectors address two-pixel colour blocks in the 512 by 16 authored texture',()=>{
  for(const byte of [0,1,64,128,254,255]){
    const u=nativeBuildingPaletteU(byte/255);
    for(let variation=0;variation<7;variation++){
      const a=nativeBuildingPaletteCoordinates(u,variation,[0,0,.5]),b=nativeBuildingPaletteCoordinates(u,variation,[1,1,1]);
      assert.equal(Math.floor(a.colour[0]*512),byte*2);assert.equal(Math.floor(b.colour[0]*512),byte*2+1);
      assert.equal(Math.floor(a.colour[1]*16),variation*2);assert.equal(Math.floor(b.colour[1]*16),variation*2+1);
      assert.equal(Math.floor(a.surface[1]*16),14);assert.equal(Math.floor(b.surface[1]*16),15);
      assert.equal(a.brightness,1);assert.equal(b.brightness,2);
    }
  }
});
test('surface palette row is independent of instance colour variation',()=>{
  const a=nativeBuildingPaletteCoordinates(.25,0,[.2,.8,.4]),b=nativeBuildingPaletteCoordinates(.25,6,[.2,.8,.4]);
  assert.deepEqual(a.surface,b.surface);assert.equal(b.colour[1]-a.colour[1],.75);
  assert.throws(()=>nativeBuildingPaletteCoordinates(.25,7,[0,0,1]),/Invalid/);
});
