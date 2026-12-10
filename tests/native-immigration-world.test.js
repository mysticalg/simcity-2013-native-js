import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {City} from '../src/simulation.js';
import {NativeHiddenUnits} from '../src/native-hidden-units.js';
import {NativeImmigrationWorld} from '../src/native-immigration-world.js';
import {createFreshNativeRegionalUnit} from '../src/native-regional-creation.js';
import {createWorkerTransactionQueue} from '../src/worker-departures.js';
import {nativeDispatchTransactionQueue} from '../src/deferred-transaction-dispatch.js';

const json = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)));
const definitions = json('assets/rules/regional-population.json');
const clock = json('assets/rules/clock.json');
const selected = json('assets/rules/city-global-resources.json');

function setup() {
  const site = selected.sites.find(row => row.key === 'CapeTrinity:1027');
  const city = new City(json('assets/catalog.json'), json('assets/rules/economy.json'), {
    nativeUnitDefinitions: {
      secondary: json('assets/rules/secondary-units.json'), resources: json('assets/rules/resource-init.json'),
    },
    nativeGlobalDefinitions: {selected, declarations: json('assets/rules/global-bins.json')},
    nativeGlobalBootstrap: {key: site.key, snapshot: json('assets/' + site.file)},
  });
  const hidden = new NativeHiddenUnits(definitions, city.nativeUnits.pool, site.key, clock).initializeBootstrap();
  city.nativeHidden = hidden;
  const pool = createWorkerTransactionQueue();
  const core = {
    transactions: pool.transactions, deferred: pool.queue, transactionPool: pool.generations,
    transactionGenerations: [], word17a0: 16, busy: 0, handlers: [], suppressDeferredByte: 0,
  };
  const registrations = [];
  const marker = [...hidden.records.values()][0];
  const creationOwners = {
    beforeCreation: [], afterCreation: [],
    journalCreated: record => registrations.push(['journal', record.root.runtime.reference.slot]),
    registerHandlers: record => registrations.push(['handlers', record.root.runtime.reference.slot]),
    publishSpatial: record => registrations.push(['spatial', record.root.runtime.reference.slot]),
    afterPlacement: record => registrations.push(['placed', record.root.runtime.reference.slot]),
  };
  const create = () => createFreshNativeRegionalUnit({
    city, hidden, core, definition: 'unit-a9c0518d', transform: structuredClone(marker.transform),
    initialNormalizedPosition: [...marker.normalizedPosition], creationTick: 16, owners: creationOwners,
  }).record;
  let reachable = true;
  const rules = Object.keys(definitions.rules);
  const entries = Object.keys(definitions.transports).map(key => parseInt(key, 16));
  const owners = {
    ruleIndex: id => rules.indexOf(id), entryIndex: resource => entries.indexOf(resource),
    canReach: (rule, context, record) => {
      assert.equal(hidden.records.get(record.root.runtime.reference.slot), record);
      assert.equal(context.global, city.nativeGlobals.bins);
      return reachable;
    },
  };
  const world = new NativeImmigrationWorld({city, hidden, definitions, core, pool, owners});
  return {city, hidden, pool, core, world, create, rules, entries, setReachable: value => {reachable = value;}};
}

test('source-disabled force-new roots follow real failure continuations without inventory, route or transaction work',()=>{
 const state=setup(),record=state.create(),slot=record.root.runtime.reference.slot;
 const before=state.hidden.snapshot(),globals=state.city.nativeGlobals.snapshot();
 state.world.owners.canReach=()=>{assert.fail('The original control predicate returns before any route test');};
 const result=state.world.runRule(slot,'8a509bf9');
 assert.deepEqual(result.trace.map(row=>[row.id,row.reason,row.applied]),[['8a509bf9','control-flags',0],['550f1ff0','control-flags',0]]);
 assert.deepEqual(state.hidden.snapshot(),before);assert.deepEqual(state.city.nativeGlobals.snapshot(),globals);assert.equal(state.pool.transactions.size,0);
});

test('genuine freshly created regional Units depart through the shared core pool and stamped Vehicle startup queue', () => {
  const state = setup();
  state.create();
  const source = state.create();
  const unitIndex = source.root.runtime.reference.slot;
  assert.equal(source.root.local.get(0xa7f15ae3).amount, 0);
  const before = state.city.nativeGlobals.bins.get(0x9c124fc1).amount;
  const result = state.world.runRule(unitIndex, '2d34dc02');
  assert.equal(result.ok, true);
  assert.deepEqual(result.trace.map(row => row.id), ['2d34dc02']);
  assert.equal(state.pool.transactions.size, 1);
  const transaction = state.pool.transactions.get(0);
  assert.equal(transaction.entry, 0x31ed442d);
  assert.equal(transaction.handler, 0x54abdf8c);
  assert.equal(transaction.rule, '2d34dc02');
  assert.equal(transaction.sourceRuleIndex, state.rules.indexOf('2d34dc02'));
  assert.equal(transaction.entryIndex, state.entries.indexOf(0x31ed442d));
  assert.deepEqual(transaction.reference10, [unitIndex, source.root.runtime.reference.stamp]);
  assert.equal(transaction.sourceUnit, unitIndex);
  assert.equal(transaction.createdTick, 16);
  assert.deepEqual(transaction.position, source.transform.position);
  assert.equal(transaction.bins.get(0xa9ecede4).amount, 1);
  assert.equal(transaction.bins.get(0x31ed442d).amount, 0);
  assert.equal(state.city.nativeGlobals.bins.get(0x9c124fc1).amount, before - 1);
  assert.equal(source.boundTransaction, -1);
  assert.deepEqual(state.core.deferred.map(row => [row.kind, row.transaction, row.stamp]), [[0, 0, transaction.stamp]]);
  const starts = [];
  nativeDispatchTransactionQueue(state.pool.queue, {
    transactionStamp: id => state.core.transactionGenerations[id], unitStamp: id => state.hidden.pool.stamp574(id),
    dispatch: [id => starts.push(state.pool.transactions.get(id)), () => assert.fail('Unexpected completion'), () => assert.fail('Unexpected cancel'), () => assert.fail('Unexpected delivery')],
  });
  assert.deepEqual(starts, [transaction]);
  assert.equal(state.pool.queue.length, 0);
});

test('the alternating original local state takes the genuine fallback action and failed reachability preserves all inventory', () => {
  const state = setup();
  const source = state.create(), unitIndex = source.root.runtime.reference.slot;
  assert.equal(source.root.local.get(0xa7f15ae3).amount, 1);
  state.setReachable(false);
  const global = state.city.nativeGlobals.snapshot();
  const hidden = state.hidden.snapshot();
  const result = state.world.runRule(unitIndex, '2d34dc02');
  assert.deepEqual(result.trace.map(row => row.id), ['2d34dc02', '2a7bb0e5']);
  assert.equal(state.pool.transactions.size, 0);
  assert.deepEqual(state.core.deferred, []);
  assert.deepEqual(state.city.nativeGlobals.snapshot(), global);
  assert.deepEqual(state.hidden.snapshot(), hidden);
  state.setReachable(true);
  const successful = state.world.runRule(unitIndex, '2d34dc02');
  assert.equal(successful.trace[1].applied, 1);
  assert.equal(state.pool.transactions.get(0).rule, '2a7bb0e5');
});

test('stale source and mismatched core ownership fail before creating or consuming a transaction', () => {
  const state = setup(), source = state.create(), unitIndex = source.root.runtime.reference.slot;
  const before = state.city.nativeGlobals.snapshot();
  state.hidden.pool.invalidate(unitIndex);
  assert.throws(() => state.world.runRule(unitIndex, '2d34dc02'), /reference/);
  assert.deepEqual(state.city.nativeGlobals.snapshot(), before);
  assert.equal(state.pool.transactions.size, 0);
  assert.throws(() => new NativeImmigrationWorld({...state, core: {...state.core, transactions: new Map()}, owners: {}}), /owners/);
});

test('replacement queues completion of the actual old binding before allocating and sending its new payload', () => {
  const state = setup();
  state.create();
  const source = state.create(), unitIndex = source.root.runtime.reference.slot;
  const old = state.world.createTransaction(unitIndex, 0x31ed442d, state.world.definitions.rules['2d34dc02']);
  source.boundTransaction = old.id;
  state.world.runRule(unitIndex, '2d34dc02');
  assert.deepEqual(state.core.deferred.map(row => [row.kind, row.transaction, row.stamp]), [
    [1, old.id, old.stamp], [0, 1, state.pool.transactions.get(1).stamp],
  ]);
  assert.equal(state.pool.transactions.get(0), old);
  assert.equal(source.boundTransaction, -1);
});

test('an unresolved registry entry fails before source/global writes or bound transaction completion', () => {
  const state = setup();
  state.create();
  const source = state.create(), unitIndex = source.root.runtime.reference.slot;
  const global = state.city.nativeGlobals.snapshot(), hidden = state.hidden.snapshot();
  state.world.owners.entryIndex = () => -1;
  assert.throws(() => state.world.runRule(unitIndex, '2d34dc02'), /indices/);
  assert.deepEqual(state.city.nativeGlobals.snapshot(), global);
  assert.deepEqual(state.hidden.snapshot(), hidden);
  assert.equal(state.pool.transactions.size, 0);
  assert.equal(state.pool.queue.length, 0);
});
