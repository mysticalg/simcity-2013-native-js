import test from 'node:test';import assert from 'node:assert/strict';
import {OriginalPedestrianRenderer} from '../src/pedestrian-renderer.js';
test('an empty city does not fetch pedestrian assets or invent visible actors',()=>{
 let urls=0;const view=new OriginalPedestrianRenderer({assetUrl:path=>{urls++;return path;}});
 assert.equal(view.update({outputs:[]},null,undefined),false);assert.equal(view.group.children.length,0);assert.equal(view.loading,undefined);assert.equal(urls,0);
 view.clear();view.dispose();view.dispose();assert.throws(()=>view.update({outputs:[]},null,0),/disposed/);
});
test('pedestrian rendering rejects missing visual clock and excessive native output counts',()=>{
 const view=new OriginalPedestrianRenderer({assetUrl:path=>path,capacity:1});
 assert.throws(()=>view.update({outputs:[{id:1}]},null),/visual animation clock/);
 assert.throws(()=>view.update({outputs:[{id:1},{id:2}]},null,0),/capacity/);
 assert.equal(view.group.children.length,0);view.dispose();
});
