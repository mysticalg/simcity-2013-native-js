import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {City} from '../src/simulation.js';import {densityOf,DENSITY_WAIT} from '../src/density-development.js';import {replayCityCommand} from '../src/offline-city.js';
const read=p=>JSON.parse(readFileSync('assets/'+p)),catalog=read('catalog.json'),rules=read('rules/economy.json'),roadTypes=read('roads/catalog.json'),trafficRules=read('roads/traffic-runtime.json');
function make(){const city=new City(catalog,rules,{roadTypes,trafficRules,roads:[{id:0,gateway:true,sourceEntry:0xf8900236,a:{x:-800,y:0},b:{x:800,y:0}}]});city.developmentPolicy=1;for(const x of [-650,-500,-350])assert.ok(city.plop({x,y:80},'power').ok);for(const x of [-700,-600,-500,-400,-300,-200])assert.ok(city.plop({x,y:-48},'water').ok);for(const x of [0,24,48,72])assert.ok(city.plop({x,y:45},'r').ok);for(const l of city.lots){l.grown=true;l.occupancy=1;l.age=1000;}const lot=city.lots.find(l=>l.category==='r');lot.growthProgress=120;const asset=catalog.find(a=>a.id==='beaa1c33-beaa1c33');const blocker={id:city.nextId++,asset:asset.id,category:'civic',x:lot.x,y:lot.y+65,w:32,h:24,angle:0,grown:true,occupancy:1,age:1000};city.lots.push(blocker);city.revision++;city.recompute();return {city,lot,blocker};}
test('a blocked full growth meter reports its blocker and repeated inspection reuses the placement result without city writes',()=>{
 const {city,lot}=make();const status=city.densityStatus(lot);assert.equal(status.progress,100);assert.equal(status.paused,true);assert.match(status.reason,/clear land/);const before=city.serialize();let assetLookups=0;const asset=city.asset.bind(city);city.asset=l=>{assetLookups++;return asset(l)};for(let i=0;i<100;i++)assert.deepEqual(city.densityStatus(lot),status);assert.ok(assetLookups<500,'unchanged inspections must not rerun the full city footprint search');assert.equal(city.serialize(),before);
});
test('tax and water interruption pause readiness; removing a real footprint blocker lets the existing lot complete its next stage',()=>{
 const {city,lot,blocker}=make();city.tick();assert.equal(densityOf(city.asset(lot)),1);assert.equal(city.densityStatus(lot).progress,100);
 city.tax=15;city.tick(2);assert.match(city.densityStatus(lot).reason,/Taxes/);city.tax=7;const water=city.lots.filter(l=>l.category==='water');city.lots=city.lots.filter(l=>l.category!=='water');city.revision++;city.tick(2);assert.match(city.densityStatus(lot).reason,/power and water/);
 city.lots.push(...water);city.revision++;city.tick(6);assert.equal(city.densityStatus(lot).paused,true);assert.match(city.densityStatus(lot).reason,/clear land/);
 city.lots=city.lots.filter(l=>l!==blocker);city.revision++;city.tick();assert.equal(densityOf(city.asset(lot)),2);assert.equal(lot.growthProgress,0);assert.ok(city.lots.includes(lot));
 const restored=make().city;restored.restore(city.serialize());assert.equal(restored.serialize(),city.serialize());
});
test('inspection caches and tax recovery preserve deterministic saved/offline simulation',()=>{
 const {city}=make(),copy=make().city;copy.restore(city.serialize());const commands=[{type:'ticks',value:2},{type:'tax',value:15},{type:'ticks',value:4},{type:'tax',value:7},{type:'ticks',value:8}];for(const command of commands){for(const l of city.lots.filter(l=>l.category==='r'))city.densityStatus(l);replayCityCommand(city,command);replayCityCommand(copy,command);}assert.equal(city.serialize(),copy.serialize());assert.equal(city.tax,7);
});

test('abandonment is a single transition and cannot invalidate every blocked development plan on subsequent ticks',()=>{
 const {city,lot}=make(),stray={...lot,id:city.nextId++,x:0,y:500,growthProgress:0,occupancy:0,abandoned:false};city.lots.push(stray);city.revision++;city.recompute();const before=city.revision;
 city.tick();assert.equal(stray.abandoned,true);assert.equal(city.revision,before+1);city.tick();const cached=city.densityPlanCache.get(lot),revision=city.revision;assert.ok(cached);
 city.tick(8);assert.equal(city.revision,revision,'an already-abandoned building is not a new geometry change');assert.equal(city.densityPlanCache.get(lot),cached);assert.equal(city.densityStatus(lot).paused,true);
});
