import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {City} from '../src/simulation.js';
import {loadNativeCityRuntimeAssets} from '../src/native-city-runtime-assets.js';
import {createNativeCityRuntimeFactory} from '../src/native-city-runtime.js';
import {loadNativeCityMaps} from '../src/native-city-maps.js';
import {STREET_ENTRY} from '../src/road-surfaces.js';
import {HeightField} from '../src/terrain.js';
const json=file=>JSON.parse(readFileSync(new URL('../'+file,import.meta.url))),assets=await loadNativeCityRuntimeAssets(json),key='CapeTrinity:1027';
const selected=json('assets/rules/city-global-resources.json'),site=selected.sites.find(row=>row.key===key);
const maps=await loadNativeCityMaps(assets.maps,key,async file=>{const bytes=readFileSync(new URL('../assets/'+file,import.meta.url));return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);});
const region=json('assets/regions/cape-trinity/region.json'),originalSite=region.sites.find(row=>row.uid===1027),terrainBytes=readFileSync(new URL('../assets/regions/cape-trinity/'+originalSite.terrain.file,import.meta.url)),terrain=new HeightField(terrainBytes.buffer.slice(terrainBytes.byteOffset,terrainBytes.byteOffset+terrainBytes.byteLength),originalSite.terrain,region);
const geometry={terrain,roads:[{id:1,sourceEntry:STREET_ENTRY,a:{x:0,y:0},b:{x:256,y:0}}],authoredRoadCurves:[],clock:assets.clock,roadTypes:json('assets/roads/catalog.json'),trafficRules:assets.traffic};
const native={...geometry,nativeUnitDefinitions:{secondary:json('assets/rules/secondary-units.json'),resources:json('assets/rules/resource-init.json')},nativeRegionalDefinitions:json('assets/rules/regional-population.json'),nativeGlobalDefinitions:{selected,declarations:json('assets/rules/global-bins.json')},nativeGlobalBootstrap:{key,snapshot:json('assets/'+site.file)},nativeMapDefinitions:assets.maps,nativeMapBootstrap:{key,fields:maps.site.fields.map(field=>({resource:field.resource,sha256:field.sha256,values:maps.baselines.get(field.resource)}))},nativeTrafficFactory:createNativeCityRuntimeFactory({assets})};
const make=options=>new City(json('assets/catalog.json'),json('assets/rules/economy.json'),options);
test('first activation adds original owners only to a wholly legacy city and preserves every existing player field',()=>{
 const legacy=make(geometry);assert.equal(legacy.plop({x:96,y:32},'r',0,'a39164d9-f2c144d4',false,false,1).ok,true);
 const old=JSON.parse(legacy.serialize()),input=structuredClone(old),city=make(native);city.restore(input);
 assert.ok(city.nativeTraffic);assert.ok(city.nativeHidden.records.size);assert.equal(city.nativeGlobals.snapshot().resources.length,selected.resources.length);
 const saved=JSON.parse(city.serialize());for(const key of Object.keys(old))assert.deepEqual(saved[key],old[key],'legacy '+key);assert.deepEqual(input,old,'first activation does not mutate the input snapshot');
 const copy=make(native);copy.restore(saved);assert.deepEqual(copy.nativeTraffic.snapshot(),city.nativeTraffic.snapshot());assert.deepEqual(copy.nativeGlobals.snapshot(),city.nativeGlobals.snapshot());
});
test('an existing partial native owner is never mistaken for first activation or refilled',()=>{
 const legacy=make(geometry),old=JSON.parse(legacy.serialize()),city=make(native);
 const partial={...old,nativeUnits:city.nativeUnits.snapshot()};city.restore(partial);
 assert.equal(city.nativeTraffic,null);assert.equal(city.nativeGlobals,null);assert.equal(city.nativeHidden,null);assert.equal(city.nativeMaps,null);assert.deepEqual(city.nativeUnits.snapshot(),partial.nativeUnits);
});
