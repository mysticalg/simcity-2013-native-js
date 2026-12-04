import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {globalBinDeclaration, selectedGlobalBins} from '../src/global-bins.js';
import {initializeResourceBins} from '../src/resource-init.js';
import {runUnitRule} from '../src/unit-rules.js';
import {initialBudgetCash, settleAdjustedBudget} from '../src/bin-rules.js';
const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url)));
const definitions=read('../assets/rules/global-bins.json');
const snapshot=read('../assets/regions/cape-trinity/1026-globals.json');
const economy=read('../assets/rules/economy.json');

test('original global declarations retain exact columns and ambiguous resources',()=>{
  assert.deepEqual(definitions.columns,{resources:'0a8df590',capacities:'0a8df591',amounts:'0a8df592'});
  assert.equal(Object.keys(definitions.bundles).length,76);
  assert.equal(Object.keys(definitions.resources).length,2558);
  assert.equal(Object.values(definitions.resources).reduce((n,rows)=>n+rows.length,0),2613);
  assert.deepEqual(globalBinDeclaration(definitions,0x66e9b6bc),{amount:5,capacity:150});
  assert.deepEqual(globalBinDeclaration(definitions,0x3136055a),{amount:90,capacity:359});
  assert.throws(()=>globalBinDeclaration(definitions,0x219a9401),/Conflicting/);
  assert.throws(()=>globalBinDeclaration(definitions,0x1ae35812),/Missing/);
});

test('all ten source layouts fit the declared global capacities without filling gaps',()=>{
  let cities=0;
  for(const template of ['cape-trinity','sunrunner-bay','whitewater-valley']){
    const manifest=read(`../assets/regions/${template}/region.json`);
    for(const site of manifest.sites){
      const state=read(`../assets/regions/${template}/${site.initialGlobals}`);
      let missing=0,conflicts=0,verified=0;
      for(const [key,amount] of Object.entries(state.amounts)){
        const rows=definitions.resources[key];
        if(!rows){missing++;continue;}
        if(new Set(rows.map(row=>row.capacity)).size>1){conflicts++;continue;}
        assert.ok(amount>=0&&amount<=rows[0].capacity,`${template}:${site.uid}:${key}`);verified++;
      }
      assert.deepEqual({missing,conflicts,verified},{missing:5,conflicts:5,verified:2416});cities++;
    }
  }
  assert.equal(cities,10);
});

test('selected global bins use observed amounts and reject absent, conflicting or overflowing state',()=>{
  const bins=selectedGlobalBins(definitions,snapshot,[0x66e9b6bc,0x3136055a]);
  assert.deepEqual(bins.get(0x66e9b6bc),{amount:5,capacity:150});
  assert.equal(bins.get(0x37964372),undefined,'partial state does not create unselected resources');
  assert.throws(()=>selectedGlobalBins(definitions,snapshot,[0x219a9401]),/Conflicting/);
  assert.throws(()=>selectedGlobalBins(definitions,snapshot,[0x1ae35812]),/Missing/);
  const absent=structuredClone(snapshot);delete absent.amounts['66e9b6bc'];
  assert.throws(()=>selectedGlobalBins(definitions,absent,[0x66e9b6bc]),/Missing/);
  const overflow=structuredClone(snapshot);overflow.amounts['66e9b6bc']=151;
  assert.throws(()=>selectedGlobalBins(definitions,overflow,[0x66e9b6bc]),/Invalid resource-bin/);
  assert.throws(()=>selectedGlobalBins(definitions,snapshot,[]));
  assert.throws(()=>selectedGlobalBins(definitions,snapshot,[0x66e9b6bc,0x66e9b6bc]));
});

test('native turbine reset and wind adjustment execute with original global capacities',()=>{
  const wind=read('../assets/rules/wind.json');
  const unit=read('../assets/rules/resource-init.json').assets[wind.asset];
  const local=initializeResourceBins(unit).bins;
  const global=selectedGlobalBins(definitions,snapshot,[0x66e9b6bc,0x3eb59739]);
  const context={local,global};
  assert.equal(runUnitRule(wind.rules.f148ba4c,context).ok,true);
  assert.equal(local.get(0x66e9b6bc).amount,5);
  const next=runUnitRule(wind.rules['4456e083'],context);
  assert.equal(next.ok,true);assert.equal(next.nextRule,'5b81899c');
  assert.deepEqual(local.get(0x66e9b6bc),{amount:6,capacity:600});
  assert.deepEqual(global.get(0x66e9b6bc),{amount:5,capacity:150});
  assert.equal(local.get(0x904a24e5).amount,0,'reset leaves native animation gate to subsequent dispatch');
});

test('compact budget declarations exactly project original resources and source receipts',()=>{
  for(const [name,id] of Object.entries(economy.resources)){
    const declaration=economy.binDeclarations[name];
    assert.deepEqual({amount:declaration.amount,capacity:declaration.capacity},globalBinDeclaration(definitions,id));
    for(const source of declaration.sources){
      const bundle=source.tgi.split(':')[2],row=definitions.resources[id.toString(16)].find(row=>row.bundle===bundle&&row.index===source.index);
      assert.ok(row);assert.equal(source.sha256,definitions.bundles[bundle].sha256);
    }
  }
  assert.equal(initialBudgetCash(economy),snapshot.amounts['37964372']);
  const noDeclaration=structuredClone(economy);delete noDeclaration.binDeclarations.money;
  assert.throws(()=>initialBudgetCash(noDeclaration),/Missing or invalid/);
  assert.throws(()=>settleAdjustedBudget(noDeclaration,50000,10,10),/Missing or invalid/);
});
