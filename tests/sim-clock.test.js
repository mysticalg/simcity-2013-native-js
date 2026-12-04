import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialCityMinute,periodState} from '../src/sim-clock.js';
import {City} from '../src/simulation.js';
const json=p=>JSON.parse(readFileSync(new URL('../assets/'+p,import.meta.url)));
const clock=json('rules/clock.json');
test('installed base clock retains two ticks per second, a 1440-tick day and native initial phase',()=>{
 assert.equal(clock.tickRate,2);const day=clock.periods.find(p=>p.id==='12952639');assert.equal(day.seconds,720);assert.equal(day.ticks,1440);assert.equal(initialCityMinute(clock),420);assert.equal(initialCityMinute(clock,60),480);
 assert.equal(clock.periods.find(p=>p.id==='d5a08f93').ticks,60);
 assert.ok(Math.abs(periodState(clock,'12952639',1020).time-1)<1e-6 || periodState(clock,'12952639',1020).time<1e-6);
 for(const def of json('regions/catalog.json'))for(const site of json('regions/'+def.folder+'/region.json').sites)assert.equal(site.initialTicks,0);
});
test('new cities use native clock phase while restoring old saves preserves saved time and the loaded clock',()=>{
 const catalog=json('catalog.json'),rules=json('rules/economy.json');
 const old=new City(catalog,rules);const saved=old.serialize();const city=new City(catalog,rules,{clock});assert.equal(city.minute,420);city.tick(2);assert.equal(city.minute,422);city.restore(saved);assert.equal(city.minute,old.minute);assert.equal(city.clock.tickRate,2);
});
test('unsupported clock scales cannot silently reinterpret city simulation minutes',()=>{
 assert.throws(()=>initialCityMinute({...clock,tickRate:4}));assert.throws(()=>initialCityMinute(clock,-1));assert.throws(()=>periodState(clock,'missing',0));
});
