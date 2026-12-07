import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {nativeLoadUnitPaths,nativeUnitPathProperties,nativeBuildUnitPathGraph} from '../src/unit-path-loader.js';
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
 assert.deepEqual(source.missing.filter(row=>row.asset),[]);
 fixture.installedCases.forEach(compare);
});
test('authored connection resources retain real per-handler rows and report an unresolved definition without fabricating lanes',()=>{
 assert.equal(Object.keys(source.pathDefinitions).length,21);
 assert.deepEqual(source.missing.map(row=>row.connection),['62e6c252']);assert.equal(source.pathDefinitions['62e6c252'],undefined);
 const car=source.pathDefinitions['03106c2e'].properties;
 assert.deepEqual(car['0bd81a2d'].value.map(key=>key[0]),[0x54abdf8c,0xcad37bd0]);assert.deepEqual(car['0bd81a2e'].value,[1,1]);
 assert.equal(source.pathDefinitions['c34881e7'].properties['0bd81a2e'],null,'a connection with no lane declaration does not inherit an invented street profile');
 for(const [identity,row]of Object.entries(source.pathDefinitions)){
  const properties=nativeUnitPathProperties(source,row.resource);
  for(const key of source.pathFields)assert.deepEqual(properties.get(parseInt(key,16)),row.properties[key],identity);
 }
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
test('actual native graph-builder composition consumes installed positions, kinds, endpoints and authored tangent samples',()=>{
 const counts={};
 for(const row of fixture.installedCases){
  const input=row.input,asset=source.assets[input.asset],properties=nativeUnitPathProperties(source,asset.visualResource),built=nativeBuildUnitPathGraph(properties,0,key=>input.registry[key]??-1);
  assert.equal(built.status,row.expected.result,input.asset);counts[built.status]=(counts[built.status]??0)+1;
  const created=row.expected.calls.filter(call=>call[0]==='create'),points=created.flatMap(call=>call[2]);
  assert.deepEqual(built.graph.nodePositions,points,input.asset);assert.deepEqual(built.graph.nodeKinds,created.map(call=>call[1]));
  assert.equal(built.graph.paths.length,created.reduce((count,call)=>count+call[2].length-1,0));assert.equal(built.pathSamples.length,built.graph.paths.length);
  for(const [node,binding]of built.graph.pathBindings.entries()){
   assert.equal(binding.connectionType,built.graph.nodeKinds[node]);assert.deepEqual([binding.entryPath,binding.exitPath],built.graph.metadataPathEnds[node]);
  }
  for(const samples of built.pathSamples){assert.equal(samples.length,10);assert.ok(samples.every((value,index)=>Number.isFinite(value)&&value>=0&&(!index||value>=samples[index-1])));}
 }
 assert.deepEqual(counts,{0:105,1:1,2:20});
 const empty=fixture.installedCases.find(row=>row.expected.result===1);assert.equal(empty.input.asset,'ad2df44a-f2c144d4');
});
