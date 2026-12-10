import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {City} from '../src/simulation.js';
import {NativeHiddenUnits} from '../src/native-hidden-units.js';
import {nativeRunRegionalMarkerBirth} from '../src/native-citizen-runtime.js';
import {NativeUnitPeriodicWorld} from '../src/native-unit-periodic-world.js';
import {NativeImmigrationWorld} from '../src/native-immigration-world.js';
import {nativeCorePeriodsFromClock, nativeSetCorePeriods} from '../src/native-core-periods.js';
import {specializeRuleSchedule} from '../src/rule-schedule.js';
import {createWorkerTransactionQueue} from '../src/worker-departures.js';
import {nativeUnitNormalizedPosition} from '../src/native-hidden-unit-phase.js';

const json = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)));
const definitions = json('assets/rules/regional-population.json');
const selected = json('assets/rules/city-global-resources.json');
const maps = json('assets/rules/residential-maps.json');
const clock = json('assets/rules/clock.json');
const transforms = json('tests/fixtures/native-unit-spawn-transform.json');

function setup(site) {
  const city = new City(json('assets/catalog.json'), json('assets/rules/economy.json'), {
    nativeUnitDefinitions: {secondary: json('assets/rules/secondary-units.json'), resources: json('assets/rules/resource-init.json')},
    nativeGlobalDefinitions: {selected, declarations: json('assets/rules/global-bins.json')},
    nativeGlobalBootstrap: {key: site.key, snapshot: json('assets/' + site.file)},
  });
  city.nativeHidden = new NativeHiddenUnits(definitions, city.nativeUnits.pool, site.key, clock).initializeBootstrap();
  const core = {word17a0: 16, busy: 0, handlers: []};
  const events = [];
  const owners = {
    beforeSuccessAction: (record, rule, count) => events.push(['success', rule.id, count, record.uid]),
    requestDeletion: (record, reference) => events.push(['delete', record.uid, {...reference}]),
    creation: {
      beforeCreation: [], afterCreation: [],
      journalCreated: record => events.push(['journal', record.definition]),
      registerHandlers: record => events.push(['handlers', record.definition]),
      publishSpatial: record => events.push(['spatial', record.definition]),
      afterPlacement: record => events.push(['placed', record.definition]),
    },
  };
  // Explicit boundary input verifies propagation. The protected runtime reset
  // pair is not inferred from these controlled values or shipped as a default.
  const constructorState = {normalizedPosition: [111, 222]};
  return {city, core, owners, events, maps, constructorState};
}

test('all twenty real regional markers execute both source birth transforms and creation rules before deletion request', () => {
  let compared = 0;
  for (const site of selected.sites) {
    const state = setup(site);
    const markers = [...state.city.nativeHidden.records.values()];
    for (const marker of markers) {
      const reference = marker.root.runtime.reference;
      const result = nativeRunRegionalMarkerBirth({...state, unitIndex: reference.slot});
      assert.equal(result.ok, true);
      assert.equal(result.deletionRequested, true);
      assert.equal(result.created.length, 2);
      for (const birth of result.created) {
        const expected = transforms.cases.find(row => row.site === site.key && row.sourceUid === marker.uid && 'unit-' + row.spawnUnit === birth.definition);
        assert.ok(expected);
        assert.deepEqual(birth.result.record.transform, expected.expected);
        assert.equal(birth.result.record.root.runtime.creationTick, 16);
        assert.deepEqual(birth.result.record.normalizedPosition, nativeUnitNormalizedPosition(expected.expected.position,maps.playArea));
        assert.equal(birth.result.record.root.runtime.phase, 'created');
        assert.equal(birth.result.record.root.runtime.reference.stamp, 1);
        compared++;
      }
      assert.equal(result.created[0].definition, 'unit-a9c0518d');
      assert.equal(result.created[1].definition, 'unit-0bae5713');
      assert.deepEqual(state.events.at(-2).slice(0, 3), ['success', '61f84e7b', 1]);
      assert.deepEqual(state.events.at(-1), ['delete', marker.uid, reference]);
    }
  }
  assert.equal(compared, 40);
});

test('missing constructor runtime values cannot allocate births or fire action observers', () => {
  const state = setup(selected.sites.find(site => site.key === 'CapeTrinity:1027'));
  const marker = [...state.city.nativeHidden.records.values()][0];
  const before = state.city.nativeHidden.snapshot(), globals = state.city.nativeGlobals.snapshot(), pool = state.city.nativeUnits.pool.snapshot();
  assert.throws(() => nativeRunRegionalMarkerBirth({...state, unitIndex: marker.root.runtime.reference.slot, constructorState: {normalizedPosition:null}}), /constructor state/);
  assert.deepEqual(state.events, []);
  assert.deepEqual(state.city.nativeHidden.snapshot(), before);
  assert.deepEqual(state.city.nativeGlobals.snapshot(), globals);
  assert.deepEqual(state.city.nativeUnits.pool.snapshot(), pool);
});

test('actual regional clocks schedule marker birth and later immigration into the shared Vehicle startup queue', () => {
  const state = setup(selected.sites.find(site => site.key === 'CapeTrinity:1027'));
  const hidden = state.city.nativeHidden, pool = createWorkerTransactionQueue();
  Object.assign(state.core, {transactions: pool.transactions, deferred: pool.queue, transactionPool: pool.generations, transactionGenerations: [], suppressDeferredByte: 0, periods: nativeCorePeriodsFromClock(clock)});
  const ruleKeys = Object.keys(definitions.rules), entryKeys = Object.keys(definitions.transports).map(key => parseInt(key, 16));
  // Real Unit and transaction ownership is exercised here. Reachability and
  // the protected reset pair are explicit boundaries of this composition.
  const immigration = new NativeImmigrationWorld({...state, hidden, definitions, core: state.core, pool, owners: {
    ruleIndex: key => ruleKeys.indexOf(key), entryIndex: key => entryKeys.indexOf(key), canReach: () => true,
  }});
  state.owners.requestDeletion = (record, reference) => {
    hidden.pool.invalidate(reference.slot);
    hidden.records.delete(reference.slot);
  };
  const queueState = {queue: [], processed: 0};
  const periodic = new NativeUnitPeriodicWorld({core: state.core, state: queueState, randomState: {word: 1}, owners: {
    prepareUnits() {},
    units: () => [...hidden.records].sort(([a], [b]) => a - b).map(([unitIndex, record]) => {
      const profile = definitions.assets[record.definition];
      return {unitIndex, record, profile, rules: definitions.rules,
        scheduleFor: instance => {
          const rule = definitions.rules[profile.periodic[instance].rule];
          return specializeRuleSchedule({...rule, propertyOperations: rule.propertyOperations.filter(row => row.opId === 0)}, profile.floatProperties).schedule;
        },
      };
    }),
    unitStamp: unitIndex => hidden.pool.stamp574(unitIndex),
    cacheWord: (unitIndex, instance) => hidden.countCacheWord(hidden.records.get(unitIndex).root.runtime.reference, instance),
    runRule: (unitIndex, instance) => {
      const record = hidden.records.get(unitIndex);
      if (record.definition === 'unit-e5b99030') nativeRunRegionalMarkerBirth({...state, unitIndex});
      else immigration.runRule(unitIndex, definitions.assets[record.definition].periodic[instance].rule);
    },
    boundTransaction: unitIndex => hidden.records.get(unitIndex)?.boundTransaction ?? -1,
    completeTransaction() {assert.fail('Successful sends must clear source binding');},
    emitUnitEvent() {assert.fail('No post-rule bound cleanup expected');},
    setBoundTransaction() {assert.fail('No post-rule bound cleanup expected');},
  }});
  const originalGlobal = state.city.nativeGlobals.bins.get(0x9c124fc1).amount;
  let tick = 0;
  for (; tick < 100 && pool.transactions.size === 0; tick++) {
    state.core.word17a0 = tick + 1;
    nativeSetCorePeriods(state.core.periods, state.core.word17a0);
    periodic.collect();
    periodic.processAll();
  }
  assert.ok(pool.transactions.size > 0, 'Original Unit clocks must eventually create an accounted moving-in transaction');
  assert.ok([...hidden.records.values()].every(record => record.definition !== 'unit-e5b99030'));
  assert.equal(state.city.nativeGlobals.bins.get(0x9c124fc1).amount, originalGlobal - pool.transactions.size);
  for (const transaction of pool.transactions.values()) {
    assert.equal(transaction.handler, 0x54abdf8c);
    assert.equal(transaction.bins.get(0xa9ecede4).amount, 1);
    assert.ok(hidden.records.has(transaction.sourceUnit));
  }
  assert.equal(pool.queue.filter(row => row.kind === 0).length, pool.transactions.size);
});
