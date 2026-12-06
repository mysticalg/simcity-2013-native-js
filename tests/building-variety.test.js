import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';
import {initialZoneVariants,nextDensityVariants} from '../src/building-variety.js';import {City} from '../src/simulation.js';import {replayCityCommand} from '../src/offline-city.js';
const json=p=>JSON.parse(readFileSync('assets/'+p)),catalog=json('catalog.json'),source=json('density/variety-source.json'),lots=json('lots/catalog.json'),rules=json('rules/economy.json'),roadTypes=json('roads/catalog.json'),trafficRules=json('roads/traffic-runtime.json');
const make=()=>new City(catalog,rules,{roadTypes,trafficRules,roads:[{id:0,gateway:true,sourceEntry:0xf8900236,a:{x:-900,y:0},b:{x:900,y:0}}]});
test('all 76 source-bound variants cover all 27 source cohorts with complete mesh and lot materials',()=>{
 assert.equal(source.units.length,76);assert.deepEqual(source.missing,[]);assert.equal(new Set(source.units.map(row=>row.model)).size,73);
 for(const category of ['r','c','i'])for(const wealth of [1,2,3])for(const density of [1,2,3])assert.ok(source.units.some(row=>row.category===category&&row.wealth===wealth&&row.density===density),[category,wealth,density].join('/'));
 for(const row of source.units){
  const asset=catalog.find(a=>a.id===row.asset);assert.ok(asset);assert.equal(asset.wealth,row.wealth);assert.equal(asset.density,row.density);assert.ok(row.wealthEvidence.some(e=>e.property==='0d084715'&&e.unitValue===row.wealth));
  const definition=lots.assets[asset.id];assert.ok(definition,asset.id+' lot missing');
  for(const id of [definition.atlas,definition.mask,definition.normal])assert.ok(existsSync('assets/'+lots.images[id].file));
  const meshes=json(asset.model);assert.ok(meshes.length);for(const mesh of meshes){assert.ok(mesh.position.length&&mesh.position.every(Number.isFinite));assert.ok(mesh.indices.every(i=>Number.isInteger(i)&&i>=0&&i<mesh.position.length/3));for(const texture of Object.values(mesh.textures))if(texture.file)assert.ok(existsSync('assets/'+texture.file));}
 }
});
test('new zoning selects multiple real low-density models and never makes wealth or density eligibility up',()=>{
 const homes=initialZoneVariants(catalog,'r'),shops=initialZoneVariants(catalog,'c');assert.ok(homes.length>=3);assert.ok(shops.length>=5);
 for(const asset of [...homes,...shops])assert.equal(asset.wealth,1);assert.ok([...homes,...shops].every(a=>a.density===1));
 const current=catalog.find(a=>a.category==='r'&&a.density===1&&a.wealth===2);
 const options=nextDensityVariants(catalog,current,7);assert.ok(options.length);assert.ok(options.every(a=>a.density===2&&a.wealth===2));
 const low=catalog.find(a=>a.category==='r'&&a.density===1&&a.wealth===1);assert.ok(new Set(Array.from({length:12},(_,i)=>nextDensityVariants(catalog,low,i)[0].model)).size>=3);
});
test('explicit variety commands survive offline replay and restore while old pending placement keeps old selection',()=>{
 const city=make(),copy=make(),oldAsset=city.parcel({x:0,y:50},'r').asset;city.developmentPolicy=1;copy.developmentPolicy=1;
 const commands=[];for(const x of [-600,-400,-200,0,200]){const command={type:'plop',point:{x,y:60},category:'r',rotation:0,alignRoad:true,varietyPolicy:1};commands.push(command);replayCityCommand(city,command);}
 assert.equal(city.varietyPolicy,1);assert.ok(new Set(city.lots.map(l=>catalog.find(a=>a.id===l.asset).model)).size>=3);
 for(const command of commands)replayCityCommand(copy,command);assert.equal(copy.serialize(),city.serialize());
 const restored=make();restored.restore(city.serialize());assert.equal(restored.varietyPolicy,1);assert.equal(restored.serialize(),city.serialize());
 const legacy=make();assert.equal(legacy.parcel({x:0,y:50},'r').asset,oldAsset);assert.equal(legacy.varietyPolicy,0);
 const before=legacy.serialize();assert.equal(legacy.plop({x:NaN,y:0},'r',0,undefined,false,true,1).ok,false);assert.equal(legacy.serialize(),before);
});
