import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeInitialUnitRuleCountCache} from '../src/unit-rule-count-cache.js';
import {NativeHiddenUnits} from '../src/native-hidden-units.js';
import {NativeUnitPool} from '../src/native-unit-pool.js';

const json = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)));
const fixture = json('tests/fixtures/native-unit-rule-count-cache.json');
const definitions = json('assets/rules/regional-population.json');
const clock = json('assets/rules/clock.json');

test('12-byte periodic cache initialization matches 64 complete original registration appends', () => {
  assert.equal(fixture.routine, '0061e490');
  assert.equal(fixture.cases.length, 64);
  for (const row of fixture.cases) {
    const records = structuredClone(row.previous);
    records.push(nativeInitialUnitRuleCountCache());
    assert.deepEqual(records, row.expected);
    assert.equal(row.index, row.previous.length);
    assert.equal(row.registeredIndex, 17);
  }
});

test('source bootstrap and fresh Unit caches are independent and persist exact words without legacy backfill', () => {
  const pool = new NativeUnitPool();
  const hidden = new NativeHiddenUnits(definitions, pool, 'CapeTrinity:1027', clock).initializeBootstrap();
  const [first, second] = [...hidden.records.values()];
  assert.deepEqual(first.countCache, [[0, -1, -1]]);
  assert.deepEqual(second.countCache, [[0, -1, -1]]);
  first.countCache[0][0] = -7;
  assert.equal(hidden.countCacheWord(first.root.runtime.reference, 0), -7);
  assert.equal(hidden.countCacheWord(second.root.runtime.reference, 0), 0);
  const slot = pool.allocate(), reference = pool.finishSetup(slot);
  const newborn = hidden.addFresh('unit-a9c0518d', {
    reference, uid: hidden.nextUid, creationTick: 16, currentTick: 16, transform: first.transform,
    normalizedPosition: first.normalizedPosition, zoneIndex: -1, graphicsGroup: 0, propertySelector: 0, boundTransaction: -1,
  });
  assert.equal(newborn.countCache.length, definitions.assets['unit-a9c0518d'].periodic.length);
  assert.ok(newborn.countCache.every(row => row[0] === 0 && row[1] === -1 && row[2] === -1));
  newborn.countCache[0][1] = 123;
  assert.equal(newborn.countCache[1][1], -1);
  const saved = JSON.parse(JSON.stringify(hidden.snapshot()));
  const restored = new NativeHiddenUnits(definitions, new NativeUnitPool(pool.snapshot()), hidden.site.key, clock).restore(saved);
  assert.deepEqual(restored.snapshot(), saved);
  const legacy = structuredClone(saved);
  for (const record of legacy.records) delete record.countCache;
  restored.restore(legacy);
  assert.deepEqual(restored.snapshot(), legacy);
  assert.throws(() => restored.countCacheWord(first.root.runtime.reference, 0), /coverage/);
  for (const edit of [record => record.countCache.pop(), record => {record.countCache[0] = [0, -1];}, record => {record.countCache[0][0] = 2 ** 31;}]) {
    const bad = structuredClone(saved);
    edit(bad.records[0]);
    const before = restored.snapshot();
    assert.throws(() => restored.restore(bad), /count cache/);
    assert.deepEqual(restored.snapshot(), before);
  }
});
