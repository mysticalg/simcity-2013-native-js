import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {nativeLoadUnitPaths,nativeUnitPathProperties} from '../src/unit-path-loader.js';
const bytes=readFileSync(new URL('../assets/traffic/unit-paths.json',import.meta.url)),source=JSON.parse(bytes);
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-unit-path-loader.json',import.meta.url)));
function compare(row){
 const input=row.input,calls=[],graph={paths:[]},properties=nativeUnitPathProperties({format:1,containers:input.containers},input.root);
 const result=nativeLoadUnitPaths(properties,input.filter,{
  getGraph(){calls.push(['graph']);return graph;},
  connectionTypeForKey(key){calls.push(['connection',key]);return input.registry[key]??-1;},
  createPath(type,points,creation,side){
   calls.push(['create',type,points,creation,side]);
   return Array.from({length:points.length-1},()=>{const id=graph.paths.length;graph.paths.push({tangents:[id*2,id*2+1]});return id;});
  },
  setTangent(id,vector){calls.push(['tangent',id,vector]);},finalizePath(id){calls.push(['finalize',id]);},
 });
 assert.deepEqual({result,calls},{result:row.expected.result,calls:row.expected.calls.filter(call=>call[0]!=='property')},input.asset??input.label);
}
test('complete authored-path loader matches the original over all 126 bundled visual declarations',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),fixture.sourceAssetsSha256);
 assert.equal(fixture.installedCases.length,126);assert.equal(Object.keys(source.assets).length,126);
 assert.equal(Object.values(source.assets).filter(row=>row.visualProperties['0caa6841']!==null).length,106);
 assert.equal(Object.values(source.assets).filter(row=>row.visualProperties['0cffe03d']!==null).length,72);
 assert.deepEqual(source.missing,[]);
 fixture.installedCases.forEach(compare);
});
test('51 original loader cases retain typed-array, range, filter, registry and inherited owner behavior',()=>{
 assert.equal(fixture.syntheticCases.length,51);fixture.syntheticCases.forEach(compare);
});
test('raw recovered containers reproduce effective visual fields without flattening their native owner',()=>{
 for(const asset of Object.values(source.assets)){
  const properties=nativeUnitPathProperties(source,asset.visualResource);
  for(const key of source.fields){const identity=parseInt(key,16),found=properties.getOwned(identity);
   assert.deepEqual(properties.get(identity),asset.visualProperties[key]);
   if(found){assert.equal(found.owner.getOwned(identity).owner,found.owner);assert.equal(found.owner.get(identity),found.value);}
  }
 }
 const input=fixture.syntheticCases.find(row=>row.input.label==='differentOwner').input,properties=nativeUnitPathProperties({format:1,containers:input.containers},input.root);
 assert.notEqual(properties.getOwned(0x0cc8fe7a).owner,properties.getOwned(0x0d9aa2bb).owner);
});
