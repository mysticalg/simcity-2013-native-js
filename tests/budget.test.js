import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {adjustBudgetTotals,settleCityBudget} from '../src/budget.js';
import {INT32_MAX} from '../src/bin-rules.js';
import {City} from '../src/simulation.js';
import {createRegionServer} from '../server/app.js';
import {runUnitRule} from '../src/unit-rules.js';
const json = path => JSON.parse(readFileSync(path));
const program = json('assets/rules/economy.json');

test('budget adjustment is the complete original three-rule maintenance continuation',()=>{
  const evidence = json('assets/rules/maintenance-source.json');
  assert.equal(program.source.sha256,evidence.source.sha256);
  assert.equal(program.adjustmentRoot,'3b785cde');
  assert.equal(evidence.rules['538d9cd6'].onSuccessRule,program.adjustmentRoot);
  assert.equal(evidence.rules['3f045de3'].onFailRule,program.adjustmentRoot);
  for (const [id,rule] of Object.entries(program.adjustmentRules))
    assert.deepEqual(rule,evidence.rules[id]);
  assert.deepEqual(Object.values(program.adjustmentRules).map(r=>r.byteOffset),[1124849,1124993,1125137]);
});

test('maintenance recovery preserves inherited category keys and additional command providers without executing unverified operations',()=>{
  const evidence=json('assets/rules/maintenance-source.json');
  assert.equal(Object.keys(evidence.rules).length,11);
  for(const rule of Object.values(evidence.rules))for(const field of ['onSuccessRule','onFailRule'])
    assert.ok(rule[field]==='00000000'||evidence.rules[rule[field]],'original branch closure must be complete');
  assert.equal(Object.keys(evidence.assets).length,13);
  const assets=['b5923139-a8a8d19e','d552c1f3-5dc95780','bbf240b9-bbf240b9'].map(id=>evidence.assets[id]);
  assert.deepEqual(assets.map(a=>a.playerProviders.length),[6,8,7]);
  assert.deepEqual(assets.map(a=>a.properties['09ae19d7'].value),[40,40,100]);
  assert.deepEqual(assets.map(a=>a.properties['0ad65f07'].value[0]),[0x0f8cfc8e,0x0f8cfc8e,0x60f5c80c]);
  assert.equal(assets[2].properties['0ad65f07'].source,'00b1b104:48e0c000:8ce11ad2');
  for(const asset of assets){
    assert.equal(asset.properties['0cec98ab'].present,false);
    assert.equal(asset.properties['0cec98ab'].source,null);
    for(const property of Object.values(asset.properties))if(property.present)assert.ok(evidence.sources[property.source]);
  }
  assert.deepEqual(evidence.registrations['0c614160'].map(ref=>ref[0]),[0xaab0d089,0x30bdd166]);
  assert.throws(()=>runUnitRule(evidence.rules['aab0d089'],{floatProperties:{'09ae19d7':40}}),/Missing native key-property state/);
});

test('native adjustment copies original totals then cancels both sides without touching raw totals',()=>{
  const original = structuredClone(program);
  for (const [income,expenses] of [[380,180],[80,180],[0,0],[180,180],[INT32_MAX,INT32_MAX],[INT32_MAX,0],[0,INT32_MAX]]) {
    const result = adjustBudgetTotals(program,income,expenses);
    assert.equal(result.income,Math.max(0,income-expenses));
    assert.equal(result.expenses,Math.max(0,expenses-income));
    assert.deepEqual(result.trace.map(r=>r.id),['3b785cde','7094d9a7','d11c328b']);
    assert.equal(result.trace[2].applied,Math.min(income,expenses));
    assert.ok(result.trace[1].changes.every(c=>c.before===0),'reset precedes raw-total copy');
    assert.deepEqual(result.trace[1].changes.map(c=>c.after),[income,expenses]);
  }
  assert.deepEqual(program,original);
});

test('matching income cannot manufacture cash when the treasury cannot cover gross expenses',()=>{
  assert.equal(settleCityBudget(program,50,80,180).cash,0);
  assert.equal(settleCityBudget(program,0,180,180).cash,0);
  const surplus=settleCityBudget(program,10,500,400);
  assert.equal(surplus.cash,110);assert.equal(surplus.debit.applied,0);assert.equal(surplus.credit.applied,100);
  assert.equal(settleCityBudget(program,INT32_MAX-20,50,40).cash,INT32_MAX-10);
  assert.equal(settleCityBudget(program,INT32_MAX,50,40).cash,INT32_MAX);
});

test('adjustment clears old adjusted amounts and refuses missing or unsupported native programs',()=>{
  const seeded=structuredClone(program);
  seeded.binDeclarations.adjustedIncome.amount=999;
  seeded.binDeclarations.adjustedExpenses.amount=456;
  const result=adjustBudgetTotals(seeded,80,180);
  assert.deepEqual(result.trace[0].changes.map(c=>[c.before,c.after]),[[999,0],[456,0]]);
  assert.equal(result.income,0);assert.equal(result.expenses,100);
  const absent=structuredClone(program);delete absent.adjustmentRules;
  assert.throws(()=>adjustBudgetTotals(absent,1,2),/Missing original/);
  const unsupported=structuredClone(program);unsupported.adjustmentRules['7094d9a7'].raw[1]=1;
  assert.throws(()=>adjustBudgetTotals(unsupported,1,2),/Unsupported native/);
  assert.throws(()=>adjustBudgetTotals(program,NaN,1),/Invalid city budget total/);
  assert.throws(()=>adjustBudgetTotals(program,1,Infinity),/Invalid city budget total/);
});

test('real city hour and restored city use native netting with no cash from an insolvent mixed city',()=>{
  const catalog=json('assets/catalog.json'),city=new City(catalog,program);
  for(const [point,type] of [[{x:72,y:-240},'power'],[{x:-40,y:-500},'r'],[{x:-40,y:-700},'water']])
    assert.equal(city.plop(point,type).ok,true);
  city.tick(20);assert.ok(city.stats.income>0&&city.stats.income<city.stats.expenses);
  city.cash=0;city.minute=539;
  const restored=new City(catalog,program);restored.restore(JSON.parse(city.serialize()));
  for(const candidate of [city,restored]) {
    candidate.tick(1);assert.equal(candidate.cash,0);
    assert.equal(candidate.budgetTrace.credit.applied,0);
    assert.equal(candidate.budgetTrace.adjustment.trace[2].applied,4);
    assert.equal(candidate.budgetTrace.adjustment.expenses,176);
  }
});

test('server replays the corrected city hour once and persists its treasury through the existing save command',async()=>{
  const city=new City(json('assets/catalog.json'),program);
  for(const [point,type] of [[{x:72,y:-240},'power'],[{x:-40,y:-500},'r'],[{x:-40,y:-700},'water']])
    assert.equal(city.plop(point,type).ok,true);
  city.tick(20);city.cash=0;city.minute=539;
  const app=await createRegionServer();await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  try {
    // Isolated in-memory diagnostic fixture. No public city is created or edited.
    const session=app.store.createSession();
    assert.equal(app.store.claim('cape-trinity',1027,session.guest,city.serialize()).ok,true);
    const base='http://127.0.0.1:'+app.server.address().port;
    const command={id:'budget_native_netting',revision:0,type:'ticks',value:1};
    const save=async()=>{
      const response=await fetch(base+'/api/regions/cape-trinity/cities/1027/commands',{
        method:'POST',headers:{Origin:base,Cookie:'simcity_session='+session.secret,'Content-Type':'application/json'},body:JSON.stringify(command)});
      assert.equal(response.status,200);return response.json();
    };
    assert.equal((await save()).revision,1);assert.equal((await save()).revision,1);
    const saved=app.store.city('cape-trinity',1027),state=JSON.parse(saved.state);
    assert.equal(saved.revision,1);assert.equal(state.cash,0);assert.equal(state.minute,540);
  } finally {await app.close();}
});
