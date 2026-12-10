import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NativeUnitPeriodicWorld} from '../src/native-unit-periodic-world.js';

const read = name => JSON.parse(readFileSync(new URL('./fixtures/' + name, import.meta.url)));
const eligible = read('native-unit-periodic-eligibility.json');
const queueFixture = read('native-unit-periodic-queue.json');

function owners(units = []) {
  return {
    prepareUnits() {}, units: () => units, unitStamp: () => 19, cacheWord: () => 0,
    runRule() {assert.fail('Unexpected dispatch');}, boundTransaction: () => -1,
    completeTransaction() {assert.fail('Unexpected completion');},
    emitUnitEvent() {assert.fail('Unexpected event');}, setBoundTransaction() {assert.fail('Unexpected binding write');},
  };
}

function unit(rule, schedule, clock, unitIndex = 0, stateByte67 = 1, createdTick = 1) {
  return {
    unitIndex, profile: {periodic: [{rule: rule.id}]}, rules: {[rule.id]: rule}, scheduleFor: () => schedule,
    record: {root: {runtime: {creationTick: createdTick}}, bytes: {'64': 1, '65': 0, '67': stateByte67}, clocks: [{rule: rule.id, clock}]},
  };
}

test('selected periodic collection preserves all 320 whole native Unit clock, chance and candidate executions', () => {
  assert.equal(eligible.cases.length, 320);
  for (const row of eligible.cases) {
    const rule = {...row.rule, id: row.rule.raw[0].toString(16).padStart(8, '0')};
    const registration = unit(rule, row.schedule, [...row.clock], row.unitIndex, row.stateByte67, row.createdTick);
    const core = structuredClone(row.core), randomState = {word: row.seed}, state = {queue: [], processed: 0};
    const provider = owners([registration]);
    provider.cacheWord = () => row.cacheWord;
    const world = new NativeUnitPeriodicWorld({core, state, randomState, owners: provider});
    world.collect();
    assert.deepEqual({clock: registration.record.clocks[0].clock, chanceWord: core.chanceWord, randomWord: randomState.word, queue: state.queue}, row.expected);
  }
});

test('candidate order matches 96 complete native priority sorts including introsort ties above 28 rows', () => {
  assert.equal(queueFixture.sorts.length, 96);
  const windows = Array.from({length: 3}, () => ({start: 0, end: 0}));
  for (const row of queueFixture.sorts) {
    const units = row.input.map(candidate => {
      const rule = {id: '00000001', raw: [1, 0]};
      return unit(rule, {priority: candidate.priority / 16, rate: 1, chance: 1, windows}, [0, -1, -1, -1, -1, -1082130432, 0], candidate.unit);
    });
    const state = {queue: [], processed: 0};
    const world = new NativeUnitPeriodicWorld({core: {word17a0: 1}, state, randomState: {word: 1}, owners: owners(units)});
    assert.equal(world.collect(), row.expected.length);
    assert.deepEqual(state.queue, row.expected);
  }
});

test('96 native unbounded consumers skip stale stamps and retain post-rule completion, event and binding order', () => {
  assert.equal(queueFixture.processing.length, 96);
  for (const {input, expected} of queueFixture.processing) {
    const state = {queue: structuredClone(input.queue), processed: input.processed};
    const bound = [...input.bound], events = [];
    const provider = {
      ...owners(), unitStamp: unitIndex => input.stamps[unitIndex],
      runRule(unitIndex, instance) {events.push(['run', unitIndex, instance]);bound[unitIndex] = input.afterRun[unitIndex];},
      boundTransaction: unitIndex => bound[unitIndex],
      completeTransaction: id => events.push(['complete', id]),
      emitUnitEvent: (...args) => events.push(['event', ...args]),
      setBoundTransaction: (unitIndex, id) => {bound[unitIndex] = id;},
    };
    const world = new NativeUnitPeriodicWorld({core: {word17a0: 1}, state, randomState: {word: 1}, owners: provider});
    const consumed = world.processAll();
    assert.deepEqual({consumed, processed: state.processed, bound, events}, expected);
  }
});

test('collection removes only its consumed prefix and sorts only newly appended candidates', () => {
  const previous = {priority: 1000, unit: 0, instance: 0, stamp: 19};
  const pending = {priority: 2000, unit: 1, instance: 0, stamp: 19};
  const state = {queue: [previous, pending], processed: 1};
  const rule = {id: '00000001', raw: [1, 0]};
  const registration = unit(rule, {priority: 1, rate: 1, chance: 1, windows: Array.from({length: 3}, () => ({start: 0, end: 0}))}, [0, -1, -1, -1, -1, -1082130432, 0], 2);
  const world = new NativeUnitPeriodicWorld({core: {word17a0: 1}, state, randomState: {word: 1}, owners: owners([registration])});
  world.collect();
  assert.equal(state.queue[0], pending);
  assert.equal(state.queue[1].priority, 16);
  assert.equal(state.processed, 0);
});

test('selected home construction keeps original instance91 in the same sorted hidden/home queue',()=>{
 const schedule={priority:0,rate:1,chance:1,windows:Array.from({length:3},()=>({start:0,end:0}))},rule={id:'427e0344',raw:[0x427e0344,0]};
 const hidden=unit(rule,schedule,[0,-1,-1,-1,-1,-1082130432,0],3),home=unit(rule,schedule,[0,-1,-1,-1,-1,-1082130432,0],8);home.profile.periodic[0].sourceInstance=91;
 const state={queue:[],processed:0},provider=owners([hidden,home]),seen=[];provider.cacheWord=(slot,instance)=>{seen.push([slot,instance]);return slot===8?-1:0;};provider.runRule=(slot,instance)=>seen.push(['run',slot,instance]);
 const world=new NativeUnitPeriodicWorld({core:{word17a0:1},state,randomState:{word:1},owners:provider});world.collect();assert.deepEqual(seen,[[3,0],[8,91]]);assert.deepEqual(state.queue.map(row=>[row.unit,row.instance]),[[3,0],[8,91]]);world.processAll();assert.deepEqual(seen.slice(2),[['run',3,0],['run',8,91]]);
});
