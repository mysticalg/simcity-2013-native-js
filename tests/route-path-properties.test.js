import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeRoutePathFlags,nativeRoutePathPropertyProviders}from'../src/route-context-inputs.js';
const json=p=>JSON.parse(readFileSync(new URL('../assets/rules/'+p,import.meta.url))),runtime=json('route-path-properties.json'),source=json('route-path-properties-source.json');
test('installed path visual properties retain their exact type, inheritance origin and source hashes',()=>{
 assert.equal(runtime.namespace,'40e1c400');assert.deepEqual(runtime.definitions,source.definitions);assert.deepEqual(runtime.unresolved,source.unresolved);assert.ok(Object.keys(runtime.definitions).length>20);
 for(const[id,properties]of Object.entries(runtime.definitions)){assert.deepEqual(properties,source.definitionEvidence[id].properties);for(const[key,value]of Object.entries(properties)){assert.ok(runtime.fields.includes(key));assert.equal(value.type,1);assert.ok(Number.isInteger(value.value)&&value.value>=0&&value.value<=255);const encoded=source.definitionEvidence[id].encodedProperties[key];assert.equal(encoded.type,value.type);assert.equal(encoded.value,value.value);assert.equal(encoded.flags&0x30,0);assert.match(source.sources[source.definitionEvidence[id].origins[key]].sha256,/^[a-f0-9]{64}$/);}}
});
test('actual installed street and connector declarations feed original path-flag behavior in an explicit index order',()=>{
 const ids=['13e5fc33','017a430a'],providers=nativeRoutePathPropertyProviders(runtime,ids),state={graph:{paths:[{nodeRecord:0},{nodeRecord:1}],pathSlots:[0,0],nodeKinds:[0,1]},pathFlags:[255,255],pathStates:[255,255]};
 for(const path of[0,1])nativeRoutePathFlags(state,path,providers);
 assert.deepEqual(state.pathFlags,ids.map(id=>runtime.definitions[id]['0db62aad']?.value??0));assert.deepEqual(state.pathStates,ids.map(id=>runtime.definitions[id]['0f9b2e0f']?.value??0));assert.equal(state.pathFlags[0],1);assert.equal(providers.getProperty(providers.getDefinition(1).properties,0x0db613dd).value,0);
 assert.throws(()=>nativeRoutePathPropertyProviders(runtime,['ffffffff']),/resolved path definitions/);
 assert.throws(()=>providers.getProperty(providers.getDefinition(0).properties,0x0a8a41da),/not recovered/,'The specialized provider cannot claim an unrecovered property is absent');
});
