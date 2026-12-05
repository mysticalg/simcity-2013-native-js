import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {nativeRoadDefinitionRecord, nativeFinalizeRoadDefinitionRecord, nativeRoadDefinitionReferenceIndex} from '../src/road-definition-record.js';
import {NativeRoadDefinitionRegistry, nativeBuildRoadFamilyMembership, nativeRoadDefinitionPropertyContainer} from '../src/road-definition-registry.js';

const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const source = json('./fixtures/native-road-definition-records.json');
const bytes = readFileSync(new URL('../assets/rules/road-definition-properties.json', import.meta.url));
const catalog = JSON.parse(bytes);
const snapshot = row => ({identity: row.identity, width: row.width, raw10: row.raw10, raw14: row.raw14,
  logicalPresent: row.logicalProperties !== null, visualPresent: row.properties !== null});
function runCase(row, installed = false) {
  const calls = [], container = installed ? nativeRoadDefinitionPropertyContainer(catalog, row.resource) :
    {identity: row.identity, get: identity => row.properties[identity.toString(16).padStart(8, '0')] ?? null};
  const logical = {identity: container.identity, get(identity) {
    calls.push(['property', identity.toString(16).padStart(8, '0')]);
    return container.get(identity);
  }}, visual = {notReadByFinalizer: true};
  const record = {...nativeRoadDefinitionRecord(), ...row.initial, logicalProperties: logical, properties: visual};
  nativeFinalizeRoadDefinitionRecord(record, {findReference(identity) {
    calls.push(['reference', identity]);
    return nativeRoadDefinitionReferenceIndex(row.referenceEntries, row.referenceFlag, identity);
  }});
  assert.equal(record.logicalProperties, logical);
  assert.equal(record.properties, visual);
  assert.deepEqual(snapshot(record), row.expected);
  assert.deepEqual(calls, row.callbacks);
  return record;
}

test('original definition constructor initializes every consumed scalar and pointer', () => {
  assert.equal(source.coldCases.length, 4);
  for (const row of source.coldCases) assert.deepEqual(snapshot(nativeRoadDefinitionRecord()), row.expected);
});

test('256 original finalizers match authored Float reads, reset ordering, strict positive gate, scalar/array Keys and actual registry lookup', () => {
  assert.equal(source.cases.length, 256);
  for (const [i, row] of source.cases.entries()) {
    const before = structuredClone(row);
    try {runCase(row);} catch (error) {error.message = `original finalizer ${i}: ${error.message}`; throw error;}
    assert.deepEqual(row, before);
  }
});

test('all 154 installed definitions use original logical widths and compose with original family construction', () => {
  assert.equal(createHash('sha256').update(bytes).digest('hex'), source.logicalCatalogSha256);
  assert.equal(source.installedCases.length, 154);
  const definitions = source.installedCases.map(row => runCase(row, true));
  assert.equal(definitions.filter(row => row.width === 1).length, 1);
  assert.ok(definitions.some(row => row.width === 200));
  assert.ok(definitions.some(row => row.width === 18.42583465576172));
  const membership = json('./fixtures/native-road-family-membership.json').installed;
  assert.deepEqual(source.installedCases.map(row => row.resource), membership.resources);
  const registry = new NativeRoadDefinitionRegistry({definitions});
  nativeBuildRoadFamilyMembership(registry, () => null);
  assert.deepEqual(registry.families, membership.expected.families);
  assert.deepEqual(registry.familyIndex, membership.expected.index);
  for (let i = 0; i < definitions.length; i++) assert.equal(registry.get(i).width, source.installedCases[i].expected.width);
});

test('reference lookup preserves unsigned key ordering, signed stored words and absent=-1 for all raw flag values', () => {
  const entries = [[0, -2], [0x80000000, 17], [0xffffffff, -0x80000000]];
  for (let flag = 0; flag < 256; flag++) {
    assert.equal(nativeRoadDefinitionReferenceIndex(entries, flag, 0), -2);
    assert.equal(nativeRoadDefinitionReferenceIndex(entries, flag, 0x80000000), 17);
    assert.equal(nativeRoadDefinitionReferenceIndex(entries, flag, 0xffffffff), -0x80000000);
    assert.equal(nativeRoadDefinitionReferenceIndex(entries, flag, 0x7fffffff), -1);
  }
  assert.throws(() => nativeRoadDefinitionReferenceIndex([[8, 1], [7, 0]], 0, 7), /sorted reference-index/);
});

test('missing logical data or required reference binding throws; nonpositive raw Float never requests a Key or registry', () => {
  assert.throws(() => nativeFinalizeRoadDefinitionRecord(nativeRoadDefinitionRecord(), null), /logical property container/);
  const seen = [], record = nativeRoadDefinitionRecord();
  record.logicalProperties = {identity: 7, get(identity) {
    seen.push(identity);
    return identity === 0x0e76a7e2 ? {type: 13, flags: 0, value: 0} : null;
  }};
  nativeFinalizeRoadDefinitionRecord(record, null);
  assert.deepEqual(seen, [0x09e6794c, 0x0e76a7e2]);
  assert.equal(record.width, 1);
  assert.equal(record.raw14, -1);
  record.logicalProperties.get = identity => identity === 0x09e6794c ? null :
    identity === 0x0e76a7e2 ? {type: 13, flags: 0, value: 1} : {type: 32, flags: 0x20, value: [[7, 123, 456]]};
  assert.throws(() => nativeFinalizeRoadDefinitionRecord(record, null), /reference registry/);
});
