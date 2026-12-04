import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initializeResourceBins} from '../src/resource-init.js';
import {specializeUnitRule, runUnitRule} from '../src/unit-rules.js';
import {specializeRuleSchedule} from '../src/rule-schedule.js';

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url)));
const program = read('../assets/rules/wind.json');
const definition = read('../assets/rules/resource-init.json').assets[program.asset];
const localBins = () => initializeResourceBins(definition).bins;
const wind = 0x66e9b6bc, animation = 0x904a24e5, power = 0x757068cf;

test('native turbine graph preserves its actual animation gate and registration categories', () => {
  assert.equal(program.source.sha256, 'a388e3c15080a4721e7d0047da180f6ee9f38292060c67892fa34b952564c381');
  assert.equal(Object.keys(program.rules).length, 22);
  assert.equal(program.registrations['08080d58'].length, 5);
  assert.equal(program.registrations['08327d49'].length, 4);
  assert.equal(program.rules['7f4cd1af'].onSuccessRule, 'f148ba4c');
  assert.equal(program.rules['5b81899c'].onSuccessRule, '0ecb8637');
  const gate = program.rules['0ecb8637'];
  assert.equal(gate.raw[32], 1);
  assert.equal(gate.handlerId, 0x54abdf8c);
  assert.equal(gate.agentTests[0].typeId, 0x4c8f415e);
  assert.equal(gate.schedule, null);
  assert.equal(program.rules['7f4cd1af'].raw[1], 0x80000000);
  assert.equal(specializeRuleSchedule(program.rules['7f4cd1af'], program.floatProperties).schedule.rate, 2);
});

test('native turbine wind and animation bins initialize from declarations, not a guessed scale', () => {
  const bins = localBins();
  assert.deepEqual(bins.get(wind), {amount:0, capacity:600});
  assert.deepEqual(bins.get(animation), {amount:0, capacity:600});
  assert.deepEqual(bins.get(0x4c47d5c0), {amount:1, capacity:16});
});

test('native wind substitutions read amounts without manufacturing global capacities', () => {
  const local = localBins();
  local.get(wind).amount = 3;
  local.get(animation).amount = 2;
  local.get(power).amount = 40;
  // Read-only amount context: no capacity exists in the recovered global snapshot.
  const global = new Map([[wind,{amount:5}]]);
  const resolved = specializeUnitRule(program.rules['f148ba4c'], {local, global});
  assert.deepEqual(resolved.scopes.local[0], {resource:wind, input:3, output:5});
  assert.deepEqual(resolved.scopes.local[1], {resource:animation, input:2, output:0});
  assert.equal(resolved.scopes.local[2].input, 40);
  assert.equal(global.get(wind).capacity, undefined);
  assert.equal(local.get(wind).amount, 3);
  assert.equal(program.rules['f148ba4c'].scopes.local[0].output, 999999);
});

test('original turbine production leaf requires four wind units and uses its original Float amount', () => {
  const local = localBins();
  const context = {local, floatProperties:program.floatProperties};
  local.get(wind).amount = 3;
  const failed = runUnitRule(program.rules['c06ee7f8'], context);
  assert.equal(failed.ok, false);
  assert.equal(failed.nextRule, 'e6972b5a');
  assert.equal(local.get(power).amount, 0);
  local.get(wind).amount = 4;
  const result = runUnitRule(program.rules['c06ee7f8'], context);
  assert.equal(result.ok, true);
  assert.equal(result.applied, 1);
  assert.equal(local.get(wind).amount, 4);
  assert.equal(local.get(power).amount, 40);
  assert.equal(result.nextRule, 'e6972b5a');
  // Global specialization alone does not provide the original global bins.
  const continuation=runUnitRule(program.rules['e6972b5a'],context);
  assert.equal(continuation.ok,false);assert.equal(continuation.reason,'missing-scope');assert.equal(continuation.scope,'global');
  assert.equal(local.get(power).amount,40);
});

test('native animation and neighbour-power gates reject execution before changing bins', () => {
  const local = localBins();
  local.get(wind).amount = 5;
  const before = [...local.bins].map(([id,bin]) => [id,{...bin}]);
  for (const identity of ['0ecb8637','61f012d8'])
    assert.throws(() => runUnitRule(program.rules[identity], {local}), /Unsupported/);
  assert.deepEqual([...local.bins], before);
  assert.equal(local.get(animation).amount, 0);
});
