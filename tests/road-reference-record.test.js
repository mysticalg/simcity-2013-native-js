import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeRoadReferenceRecord, nativeFinalizeRoadReferenceRecord, nativeResolveRoadPropertyGroup, nativeBindRoadReferenceVisual} from '../src/road-reference-record.js';

const source = JSON.parse(readFileSync(new URL('./fixtures/native-road-reference-records.json', import.meta.url)));
const snapshot = record => ({identity: record.identity, rawC: record.rawC, raw10: record.raw10,
  logicalPresent: record.logicalProperties !== null, visualPresent: record.properties !== null});
function propertiesFor(row, calls) {
  return {identity: row.identity, group: row.sourceGroup, get(identity) {
    const name = identity.toString(16).padStart(8, '0');
    calls.push(['property', name]);
    return row.properties[name] ?? null;
  }};
}

test('the separate original 20-byte constructor initializes all five words', () => {
  assert.equal(source.coldCases.length, 4);
  for (const row of source.coldCases) assert.deepEqual(snapshot(nativeRoadReferenceRecord()), row.expected);
});

test('256 original reference finalizers match identity, raw third/first Key words and retained field on getter failure', () => {
  assert.equal(source.finalizers.length, 256);
  let retained = 0;
  for (const row of source.finalizers) {
    const calls = [], logical = propertiesFor(row, calls), visual = {};
    const record = {...nativeRoadReferenceRecord(), ...row.initial, logicalProperties: logical, properties: visual};
    nativeFinalizeRoadReferenceRecord(record);
    assert.equal(record.logicalProperties, logical);
    assert.equal(record.properties, visual);
    assert.deepEqual(snapshot(record), row.expected);
    assert.deepEqual(calls, row.callbacks);
    if (record.raw10 === row.initial.raw10) retained++;
  }
  assert.ok(retained > 30);
});

test('512 original namespace resolutions preserve zero/default and partial field inheritance in the original order', () => {
  assert.equal(source.namespaceCases.length, 512);
  for (const row of source.namespaceCases)
    assert.equal(nativeResolveRoadPropertyGroup(row.sourceGroup, row.group), row.expected);
  assert.equal(nativeResolveRoadPropertyGroup(0x40e0c100, 0), 0x40e0c100);
  assert.equal(nativeResolveRoadPropertyGroup(0x40e0c100, 0x480000ff), 0x48e0c100);
  assert.equal(nativeResolveRoadPropertyGroup(0x40e0c100, 0x400002ff), 0x40e00200);
  assert.equal(nativeResolveRoadPropertyGroup(0x40e0c100, 0xffffffff), 0xffffffff);
});

test('384 original visual bindings match override precedence, namespace resolution, default group and direct logical fallback', () => {
  assert.equal(source.bindings.length, 384);
  let failedOverrides = 0;
  for (const row of source.bindings) {
    const before = structuredClone(row), propertyCalls = [], calls = [];
    const logical = propertiesFor(row, propertyCalls), visual = {get() {throw Error('not read by binding');}};
    const result = nativeBindRoadReferenceVisual(logical, row.groupIndex, row.visualGroups,
      {load(identity, group) {calls.push(['load', identity, group]); return row.loadSucceeds ? visual : null;}});
    assert.equal(result.loaded, row.expected.loaded);
    assert.equal(result.properties, row.expected.target === 'logical' ? logical : visual);
    assert.deepEqual(propertyCalls, row.propertyCallbacks);
    assert.deepEqual(calls, row.callbacks.filter(call => call[0] === 'load'));
    // The source retains one fallback reference. JS retains the returned
    // object; native addref/release timing is not emulated.
    assert.equal(row.callbacks.filter(call => call[0] === 'addref').length, result.loaded ? 0 : 1);
    if (row.properties['08e17ed7']?.type === 32 && !row.loadSucceeds) {
      assert.equal(calls.length, 1);
      failedOverrides++;
    }
    assert.deepEqual(row, before);
  }
  assert.ok(failedOverrides > 25);
});

test('missing source groups or typed values are rejected instead of guessing a resource namespace', () => {
  assert.throws(() => nativeResolveRoadPropertyGroup(undefined, 0), /unsigned resource groups/);
  const logical = {identity: 7, get: () => ({type: 32, flags: 0, value: [1, 2, 0]})};
  assert.throws(() => nativeBindRoadReferenceVisual(logical, 0, [], {load: () => null}), /unsigned resource groups/);
  assert.throws(() => nativeFinalizeRoadReferenceRecord(nativeRoadReferenceRecord()), /logical reference container/);
  assert.throws(() => nativeBindRoadReferenceVisual(logical, 0, [[1]], {load: () => null}), /visual group index/);
});
