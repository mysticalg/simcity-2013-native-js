import{test}from'node:test';import assert from'node:assert/strict';import{RegionCache,replayCityCommand}from'../src/offline-city.js';import{readFileSync}from'node:fs';import{City}from'../src/simulation.js';
const storage=()=>{const m=new Map();return{getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),m}};
test('revision-scoped recovery checkpoints atomically retire saved journals and isolate identities',()=>{
 const s=storage(),a=new RegionCache(s,'backend','alice'),b=new RegionCache(s,'backend','bob'),city={revision:0,mine:true,state:{format:1}};
 a.write('city',city,'cape',1);a.write('draft',{revision:0,draft:[{type:'tax',value:9}]},'cape',1);a.write('batch',{batch:{id:'retry'},state:{format:1}},'cape',1);
 assert.equal(b.read('city','cape',1),null);assert.equal(a.pending('cape',1).draft.length,1);
 a.commit('cape',1,{...city,revision:1},{revision:1,draft:[{type:'ticks',value:3}]});
 assert.equal(a.read('batch','cape',1),null);assert.deepEqual(a.pending('cape',1).draft,[{type:'ticks',value:3}]);
 a.write('draft',{revision:1,draft:[{type:'ticks',value:4}]},'cape',1);assert.equal(a.pending('cape',1).draft[0].value,4);
 a.commit('cape',1,{...city,revision:1},null);assert.equal(a.pending('cape',1),null,'Explicit discard retires a journal even at the same cloud revision');a.commit('cape',1,{...city,revision:2},null);assert.equal(a.pending('cape',1),null);assert.equal(a.read('city','cape',1).revision,2);
});
test('cached city commands replay simulation, speed and tax with exact preserved command order',()=>{
 const catalog=JSON.parse(readFileSync('assets/catalog.json')),rules=JSON.parse(readFileSync('assets/rules/economy.json')),city=new City(catalog,rules),commands=[{type:'speed',value:3},{type:'tax',value:11},{type:'ticks',value:17},{type:'speed',value:0}],expected=new City(catalog,rules);
 expected.speed=3;expected.tax=11;expected.recompute();expected.tick(17);expected.speed=0;for(const command of commands)replayCityCommand(city,command);
 assert.equal(city.serialize(),expected.serialize());assert.throws(()=>replayCityCommand(city,{type:'unknown'}),/Unknown/);
});
