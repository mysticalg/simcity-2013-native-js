import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {selectedGlobalBins} from '../src/global-bins.js';
import {runGlobalRule} from '../src/global-rules.js';
const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url)));
const program=read('../assets/rules/environment.json'),definitions=read('../assets/rules/global-bins.json');
const snapshot=read('../assets/regions/cape-trinity/1026-globals.json');
const binsFor=ids=>selectedGlobalBins(definitions,snapshot,ids);

test('original environment registrations retain rain probability and native timing windows',()=>{
  assert.equal(Object.keys(program.rules).length,7);
  assert.equal(program.bundle.registrationColumn,'0a989afa');
  assert.equal(program.identities.names.kResourceIDEnvNumActiveRainStorm,'005f13b8');
  assert.equal(program.identities.names.kResourceIDEnvNumClouds,'ce7bff0f');
  const rain=program.rules.b520ab37;
  assert.equal(rain.schedule.chance,.5);assert.equal(rain.schedule.rate,60);
  assert.equal(rain.schedule.windows[0].period,0x12952639);
  assert.equal(rain.schedule.windows[0].start,Math.fround(14/24));
  assert.equal(rain.schedule.windows[0].end,Math.fround(2/24));
  assert.equal(program.rules['220a93bd'].schedule.rate,240);
  assert.equal(program.rules['830e6e83'].schedule.triggerPeriod,0xd5a08f93);
  assert.deepEqual(program.globalRuleWindOperationScan,{records:573,rules:[]});
});

test('explicit original rain application respects the one-storm capacity and clears original cloud state',()=>{
  const bins=binsFor([0x005f13b8,0xce7bff0f]);
  assert.equal(bins.get(0x005f13b8).capacity,1);
  assert.equal(runGlobalRule(program.rules.b520ab37,{bins}).applied,1);
  assert.equal(bins.get(0x005f13b8).amount,1);
  assert.equal(runGlobalRule(program.rules.b520ab37,{bins}).applied,0);
  bins.get(0xce7bff0f).amount=3; // Explicit isolated input, not a claimed cloud producer.
  const end=runGlobalRule(program.rules['220a93bd'],{bins});
  assert.equal(end.ok,true);assert.equal(end.nextRule,'00000000');
  assert.equal(bins.get(0x005f13b8).amount,0);assert.equal(bins.get(0xce7bff0f).amount,0);
});

test('original pollution rollover replaces hourly amount and clears produced amount without consuming another bin',()=>{
  const bins=binsFor([0x11a2434e,0x8e25d7fb,0x66e9b6bc]);
  bins.get(0x11a2434e).amount=90;bins.get(0x8e25d7fb).amount=137;
  const result=runGlobalRule(program.rules['830e6e83'],{bins});
  assert.equal(result.ok,true);assert.equal(result.applied,1);
  assert.equal(bins.get(0x11a2434e).amount,137);assert.equal(bins.get(0x8e25d7fb).amount,0);
  assert.equal(bins.get(0x66e9b6bc).amount,5);
  assert.equal(program.rules['830e6e83'].operations[0].input,999999);
});

test('unsupported global actions, substitutions and missing decoded data fail before resource writes',()=>{
  const bins=binsFor([0x005f13b8,0xce7bff0f]),before=[...bins.bins].map(([id,bin])=>[id,{...bin}]);
  for(const change of [r=>r.raw[1]=1,r=>r.raw[21]=1,r=>r.globalPropertySetsPresent=true,
    r=>r.fromBinOperations[0].rawTargetFlags=16,r=>r.fromBinOperations[0].targetOperationIndex=99,
    r=>r.fromBinOperations[0].sourceResource=0xffffffff,r=>r.fromBinOperations=[]]){
    const rule=structuredClone(program.rules['220a93bd']);change(rule);
    assert.throws(()=>runGlobalRule(rule,{bins}));assert.deepEqual([...bins.bins],before);
  }
});

test('original global record and schedule/dynamic pool fixture decode with bounded offsets',()=>{
  const evidence=read('./fixtures/environment-global-source.json');
  for(const [file,receipt] of Object.entries(evidence.files))
    assert.equal(createHash('sha256').update(readFileSync(new URL('./fixtures/'+file,import.meta.url))).digest('hex'),receipt.sha256);
  const result=spawnSync(process.platform==='win32'?'python':'python3',['tests/erz_global_parser_test.py'],{encoding:'utf8'});
  assert.equal(result.status,0,result.stdout+result.stderr);
});
