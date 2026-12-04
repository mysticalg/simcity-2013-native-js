import{test}from'node:test';import assert from'node:assert/strict';import*as THREE from'three';const originalFetch=globalThis.fetch;globalThis.fetch=async()=>({ok:true,json:async()=>({})});globalThis.document={baseURI:'https://test.invalid/',documentElement:{dataset:{build:'test'}}};const{CityView}=await import('../src/renderer.js');globalThis.fetch=originalFetch;
test('zoning retains existing lot geometry, rebuilds changed lots only and disposes removed surfaces',()=>{
 const view=Object.create(CityView.prototype);let built=0,disposed=0;Object.assign(view,{lastRevision:-1,cityActive:false,renderer:{shadowMap:{}},roadKey:'[]',lotKey:null,lots:new THREE.Group(),lotMaterials:new Map([['a',{}]]),assetsReady:true});view.lotSurface=()=>{built++;const geometry=new THREE.PlaneGeometry(1,1);geometry.addEventListener('dispose',()=>disposed++);const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial());mesh.userData.ephemeral=true;return mesh;};
 const city={revision:1,roads:[],lots:Array.from({length:1000},(_,id)=>({id,asset:'a',x:id,y:0,w:1,h:1,angle:0,category:'r',grown:false})),asset:()=>({id:'a'})};view.sync(city);assert.equal(built,1000);const first=view.lotEntries.get(0).group;
 city.lots.push({...city.lots[0],id:1000,x:1000});city.revision++;view.sync(city);assert.equal(built,1001);assert.equal(view.lotEntries.get(0).group,first);assert.equal(disposed,0);
 city.lots[1].x=1.5;city.revision++;view.sync(city);assert.equal(built,1002);assert.equal(disposed,1);
 city.lots.shift();city.revision++;view.sync(city);assert.equal(built,1002);assert.equal(disposed,2);assert.equal(view.lotEntries.has(0),false);
 view.clear(view.lots);assert.equal(disposed,1002);city.revision++;view.sync(city);assert.equal(view.lots.children.length,1000);assert.equal(built,2002);
});
