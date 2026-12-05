import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeReadRoadPropertyArrays} from '../src/road-property-arrays.js';
const source = JSON.parse(readFileSync(new URL('./fixtures/native-road-property-arrays.json', import.meta.url)));

function bindings(row, calls) {
  const containers = new Map(Object.keys(row.nodes).map(name => [name, {}]));
  for (const [name, container] of containers) container.getOwned = identity => {
    calls.push(['property', name, identity.toString(16).padStart(8, '0')]);
    const seen = new Set();
    for (let current = name; current !== null; current = row.nodes[current].parent ?? null) {
      assert.ok(!seen.has(current)); seen.add(current);
      const value = row.nodes[current].properties[identity.toString(16).padStart(8, '0')];
      if (value !== undefined) return {owner: containers.get(current), value};
    }
    return null;
  };
  return row.root === null ? null : containers.get(row.root);
}
test('385 complete original parallel-array reads match ownership, optional misses, strict array types/counts, partial outputs and 255-descriptor limit', () => {
  assert.equal(source.cases.length, 385);
  for (const [i, row] of source.cases.entries()) {
    const calls = [], before = structuredClone(row);
    const result = nativeReadRoadPropertyArrays(bindings(row, calls), row.descriptors);
    assert.deepEqual({count: result.count, outputs: result.values.map(value => value === undefined ?
      {state: 'unwritten'} : value === null ? {state: 'null'} : {state: 'value', value})}, row.expected, `original array ${i}`);
    assert.deepEqual(calls, row.callbacks, `original callbacks ${i}`);
    assert.deepEqual(row, before);
  }
});
test('the first inherited array redirects subsequent reads to its owner; child overrides are not combined with parent arrays', () => {
  const calls = [], row = {root: 'child', nodes: {
    child: {parent: 'parent', properties: {'00000002': {type: 1, flags: 0x10, value: [0]}}},
    parent: {parent: null, properties: {'00000001': {type: 9, flags: 0x10, value: [19]}, '00000002': {type: 1, flags: 0x10, value: [1]}}}
  }};
  const result = nativeReadRoadPropertyArrays(bindings(row, calls), [{identity: 1, type: 9}, {identity: 2, type: 0x80000001}]);
  assert.deepEqual(result, {count: 1, values: [[19], [1]]});
  assert.deepEqual(calls, [['property', 'child', '00000001'], ['property', 'parent', '00000002']]);
});
test('unavailable owner-aware property bindings fail explicitly', () => {
  assert.throws(() => nativeReadRoadPropertyArrays({get() {return null;}}, [{identity: 7, type: 9}]), /owner-aware/);
  assert.throws(() => nativeReadRoadPropertyArrays(null, [{identity: -1, type: 9}]), /descriptors/);
});
