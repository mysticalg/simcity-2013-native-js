import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeSinkDefinition, nativeFinalizeSinkDefinition} from '../src/sink-definition.js';
const source = JSON.parse(readFileSync(new URL('./fixtures/native-sink-definitions.json', import.meta.url)));
function ownedBindings(row, calls) {
  const nodes = new Map(Object.keys(row.nodes).map(name => [name, {}]));
  for (const [name, container] of nodes) {
    container.identity = row.nodes[name].identity;
    container.getOwned = identity => {
      calls.push(['property', name, identity.toString(16).padStart(8, '0')]);
      const seen = new Set();
      for (let current = name; current !== null; current = row.nodes[current].parent ?? null) {
        assert.ok(!seen.has(current)); seen.add(current);
        const value = row.nodes[current].properties[identity.toString(16).padStart(8, '0')];
        if (value !== undefined) return {owner: nodes.get(current), value};
      }
      return null;
    };
    container.get = identity => container.getOwned(identity)?.value ?? null;
  }
  return nodes.get(row.root);
}
const snapshot = record => ({identity: record.identity, rawC: record.rawC, raw2c: record.raw2c,
  masks: record.masks, flag50: record.flag50, flag51: record.flag51, raw54: record.raw54,
  checks: record.checks, logicalPresent: record.logicalProperties !== null, visualPresent: record.properties !== null});
test('the original 104-byte sink constructor initializes every consumed field without assuming padding contents', () => {
  assert.equal(source.coldCases.length, 4);
  for (const row of source.coldCases) assert.deepEqual(snapshot(nativeSinkDefinition()), row.expected);
});
test('264 complete original sink finalizers match owner-aware filters, both mask pairs, flags, references and check bytes', () => {
  assert.equal(source.cases.length, 264);
  for (const [i, row] of source.cases.entries()) {
    const before = structuredClone(row), propertyCalls = [], referenceCalls = [];
    const logical = ownedBindings(row, propertyCalls), visual = {};
    const record = {...nativeSinkDefinition(), ...structuredClone(row.initial), logicalProperties: logical, properties: visual};
    const masks = record.masks, rawC = record.rawC, checks = record.checks;
    nativeFinalizeSinkDefinition(record, {findReference(identity) {
      referenceCalls.push(['reference', identity]);
      return row.references.find(pair => pair[0] === identity)?.[1] ?? -1;
    }});
    assert.deepEqual(snapshot(record), row.expected, `original sink ${i}`);
    assert.deepEqual(propertyCalls, row.propertyCallbacks, `property calls ${i}`);
    assert.deepEqual(referenceCalls, row.referenceCallbacks, `reference calls ${i}`);
    assert.equal(record.logicalProperties, logical); assert.equal(record.properties, visual);
    assert.equal(record.masks, masks); assert.equal(record.rawC, rawC); assert.equal(record.checks, checks);
    assert.deepEqual(row, before);
  }
});
test('unavailable sink property ownership is an explicit dependency', () => {
  assert.throws(() => nativeFinalizeSinkDefinition(nativeSinkDefinition(), null), /owner-aware/);
});
