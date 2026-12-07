import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {City} from '../src/simulation.js';
const json=file=>JSON.parse(readFileSync(new URL('../assets/'+file,import.meta.url))),catalog=json('catalog.json'),economy=json('rules/economy.json'),unitControls=json('rules/unit-controls.json');

function reconcile(city){
 const rows=Object.values(city.stats.budgetCategories);
 assert.ok(Math.abs(rows.reduce((sum,row)=>sum+row.income,0)-city.stats.income)<1e-8);
 assert.ok(Math.abs(rows.reduce((sum,row)=>sum+row.expenses,0)-city.stats.expenses)<1e-8);
}
test('native-panel ledger uses the same live income/maintenance contributions and survives shutdown, tax, reload and legacy policy',()=>{
 const city=new City(catalog,economy,{unitControls,roads:[{id:0,gateway:true,a:{x:-500,y:0},b:{x:500,y:0}}]});city.maintenancePolicy=1;
 assert.ok(city.plop({x:-200,y:64},'power').ok);assert.ok(city.plop({x:0,y:48},'water').ok);
 reconcile(city);assert.equal(city.stats.budgetCategories.Power.expenses,80);assert.equal(city.stats.budgetCategories.Water.expenses,100);
 for(const lot of city.lots)assert.ok(city.toggleUnit(lot.id).ok);
 reconcile(city);assert.equal(city.stats.expenses,0);
 const restored=new City(catalog,economy,{unitControls});restored.restore(city.serialize());reconcile(restored);assert.equal(restored.stats.expenses,0);
 restored.maintenancePolicy=0;restored.recompute();reconcile(restored);assert.equal(restored.stats.expenses,180);
 const home=catalog.find(asset=>asset.category==='r'&&asset.density===1);
 restored.lots.push({id:restored.nextId++,asset:home.id,category:'r',x:200,y:40,w:home.size[0],h:home.size[1],angle:0,grown:true,occupancy:.73,age:50});
 restored.recompute();reconcile(restored);const before=restored.stats.income;assert.ok(before>0);
 restored.tax=12;restored.recompute();reconcile(restored);assert.ok(restored.stats.budgetCategories.r.income>before);
 restored.lots.at(-1).abandoned=true;restored.recompute();reconcile(restored);assert.equal(restored.stats.income,0);
});
